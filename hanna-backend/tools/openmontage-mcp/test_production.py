import json,os,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image
import production as p
import server

class ProductionTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.env=patch.dict(os.environ,{"HANA_VIDEO_WORKSPACE":self.temp.name})
        self.env.start()
        root=p._workspace()
        Image.new("RGB",(240,150),"red").save(root/"inbox"/"a.png")
        Image.new("RGB",(240,150),"blue").save(root/"inbox"/"b.png")
    def tearDown(self):
        self.env.stop();self.temp.cleanup()
    def test_pinned_anime_routes_and_twelve_refs(self):
        result=p.inspect_production_route("anime-short","motion")
        self.assertEqual(result["gate"],"HOLD")
        self.assertEqual(len(result["source_registry"]),12)
        self.assertTrue(all(len(x["commit"])==40 for x in result["source_registry"]))
        self.assertTrue(result["source_links"][-1].endswith("/motion.md"))
    def test_plan_validator_and_hold(self):
        plan=json.loads((p.SKILL/"example-plan.json").read_text())
        result=p.validate_anime_plan(plan)
        self.assertEqual((result["status"],result["gate"],result["frames"]),("PLAN_VALID","HOLD",720))
        plan["shots"][1]["start"]+=1
        self.assertEqual(p.validate_anime_plan(plan)["status"],"INVALID")
    def test_old_render_no_fake_output(self):
        proj=server._create_project("synthetic")["project_id"]
        server._add_scene(proj,"Plan only")
        result=server._render_video(proj)
        self.assertEqual(result["status"],"HOLD")
        self.assertNotIn("output",result)
    def test_rights_and_paths_fail_closed(self):
        with self.assertRaisesRegex(ValueError,"rights"):
            p.render_motion_comic([{"art_file":"a.png","seconds":1}])
        with self.assertRaisesRegex(ValueError,"paths"):
            p.render_motion_comic([{"art_file":"../a.png","seconds":1,"rights_confirmed":True}])
        self.assertEqual(list((p._workspace()/"renders").glob("*.mp4")),[])
    def test_actual_silent_two_shot_proof(self):
        result=p.render_motion_comic([
            {"art_file":"a.png","seconds":1,"rights_confirmed":True},
            {"art_file":"b.png","seconds":1,"rights_confirmed":True,"camera":"hold"}
        ],320,180,24)
        self.assertTrue(Path(result["output"]).is_file())
        self.assertEqual(result["frames"],48)
        self.assertEqual(result["seconds"],2)
        self.assertFalse(result["provider_called"])
        self.assertFalse(result["published"])
        self.assertEqual(result["sha256"],p.sha(Path(result["output"])))

if __name__=="__main__": unittest.main()
