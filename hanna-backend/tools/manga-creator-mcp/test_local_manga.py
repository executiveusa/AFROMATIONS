import hashlib
import json
import os
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from PIL import Image
from pypdf import PdfReader
import local_manga as m
import server


class MangaTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.env = patch.dict(os.environ, {"HANA_MANGA_WORKSPACE": self.temp.name})
        self.env.start()
        inbox = m.root() / "inbox"
        for name, color in [("red.png", (210, 0, 0)), ("blue.png", (0, 40, 210)),
                            ("green.png", (0, 180, 0)), ("yellow.png", (220, 210, 0))]:
            Image.new("RGB", (240, 240), color).save(inbox / name)
        self.id = m.create_manga("Original test", "Synthetic fixtures")["manga_id"]
        self.page = m.add_page(self.id, "four-grid")["page_id"]

    def tearDown(self):
        self.env.stop()
        self.temp.cleanup()

    def fill_page(self):
        for i, name in enumerate(("red.png", "blue.png", "green.png", "yellow.png")):
            m.add_panel(self.id, self.page, i, art_file=name, rights_confirmed=True)

    def test_real_rtl_layout_and_source_integrity(self):
        self.fill_page()
        result = m.render_page(self.id, self.page, dpi=72)
        with Image.open(result["output"]) as im:
            coords = list(m.panel_boxes(m.load(self.id)["pages"][0], "rtl", *im.size))
            colors = [im.getpixel(((x0+x1)//2,(y0+y1)//2)) for x0,y0,x1,y1 in coords]
            self.assertEqual(colors, [(210,0,0),(0,40,210),(0,180,0),(220,210,0)])
            self.assertGreater(coords[0][0], coords[1][0])
            self.assertGreater(coords[2][0], coords[3][0])
        self.assertEqual(result["sha256"], hashlib.sha256(Path(result["output"]).read_bytes()).hexdigest())
        sha = m.load(self.id)["pages"][0]["panels"]["0"]["art"]["sha256"]
        self.assertEqual(sha, hashlib.sha256((m.root()/"inbox"/"red.png").read_bytes()).hexdigest())

    def test_missing_rights_missing_art_invalid_path_and_bounds(self):
        with self.assertRaisesRegex(ValueError, "confirm rights"):
            m.add_panel(self.id,self.page,0,art_file="red.png")
        with self.assertRaisesRegex(ValueError,"relative"):
            m.add_panel(self.id,self.page,0,art_file="../red.png",rights_confirmed=True)
        with self.assertRaisesRegex(ValueError,"index"):
            m.add_panel(self.id,self.page,4,art_file="red.png",rights_confirmed=True)
        m.add_panel(self.id,self.page,0,art_prompt="A sketch")
        with self.assertRaisesRegex(ValueError,"Missing actual"):
            m.render_page(self.id,self.page)
        with self.assertRaisesRegex(ValueError,"Missing actual"):
            m.export_manga(self.id)
        self.assertEqual(list((m.root()/"exports").glob("**/*.pdf")),[])

    def test_bubble_persists_and_panel_update_does_not_duplicate(self):
        self.fill_page()
        m.add_text_bubble(self.id,self.page,0,"Hello.",position="top-left",language="en")
        m.add_panel(self.id,self.page,0,art_prompt="Revised")
        p=m.load(self.id)["pages"][0]
        self.assertEqual(len(p["panels"]),4)
        self.assertEqual(p["panels"]["0"]["bubbles"][0]["text"],"Hello.")
        self.assertTrue(Path(m.render_page(self.id,self.page,dpi=72)["output"]).is_file())

    def test_pdf_cbz_chronology_and_right_binding(self):
        self.fill_page()
        page2=m.add_page(self.id,"single")["page_id"]
        m.add_panel(self.id,page2,0,art_file="red.png",rights_confirmed=True)
        pdf=m.export_manga(self.id,"pdf")
        doc=PdfReader(pdf["output"])
        self.assertEqual(len(doc.pages),2)
        self.assertEqual(doc.viewer_preferences.direction,"/R2L")
        self.assertEqual(doc.page_layout,"/TwoPageRight")
        cbz=m.export_manga(self.id,"cbz")
        with zipfile.ZipFile(cbz["output"]) as z:
            self.assertEqual(z.namelist(),["page_001.png","page_002.png","ComicInfo.xml"])
            self.assertIn(b"YesAndRightToLeft",z.read("ComicInfo.xml"))
        self.assertFalse(pdf["published"])
        self.assertEqual(pdf["spend"],0)

    def test_mcp_errors_are_not_success(self):
        req={"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"render_page","arguments":{"manga_id":self.id,"page_id":self.page}}}
        self.assertTrue(server.handle_request(req)["result"]["isError"])

    def test_cover_derivative_does_not_mutate_original(self):
        self.fill_page()
        original = m.root()/"inbox"/"red.png"
        before = original.read_bytes()
        m.add_panel(self.id,self.page,0,art_file="red.png",rights_confirmed=True,fit="cover")
        result = m.render_page(self.id,self.page,dpi=72)
        self.assertTrue(Path(result["output"]).is_file())
        self.assertEqual(original.read_bytes(),before)
        with self.assertRaisesRegex(ValueError,"fit"):
            m.add_panel(self.id,self.page,0,fit="random")

    def test_unverified_japanese_lettering_is_hold(self):
        self.fill_page()
        m.add_text_bubble(self.id,self.page,0,"日本語",language="ja")
        with self.assertRaisesRegex(ValueError,"Japanese vertical"):
            m.render_page(self.id,self.page,dpi=72)

    def test_ltr_is_not_reversed(self):
        p=m.load(self.id)
        coords=list(m.panel_boxes(p["pages"][0],"ltr",1000,1400))
        self.assertLess(coords[0][0],coords[1][0])


if __name__=="__main__":
    unittest.main()
