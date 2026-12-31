// Hana's 3D characters: the model only picks a look (a small JSON spec). This file builds the
// Blender script from it, so the face, body and camera always work and no model code is run.
export const EARS = ['fox', 'cat', 'bunny', 'human'] as const
export const HAIR = ['short', 'long', 'bun', 'spiky', 'none'] as const
export const OUTFITS = ['robe', 'jacket', 'tunic'] as const
export const PROPS = ['lantern_staff', 'orb_staff', 'sword', 'book', 'none'] as const

export type Look = {
  name: string
  skin: string; hair_color: string; eyes: string; outfit_color: string; accent: string
  ears: (typeof EARS)[number]; hair: (typeof HAIR)[number]; outfit: (typeof OUTFITS)[number]; prop: (typeof PROPS)[number]
  hood: boolean; tail: boolean
}

export const LOOK_TASK = `Reply with one short sentence about the character, then a single json code block with exactly these keys:
name (letters only), skin, hair_color, eyes, outfit_color, accent (all "#rrggbb"; for animal characters skin is the fur color),
ears (${EARS.join('|')}), hair (${HAIR.join('|')}), outfit (${OUTFITS.join('|')}), prop (${PROPS.join('|')}), hood (true|false), tail (true|false).`

const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T): T => options.includes(value as T) ? (value as T) : fallback
// Manga is black and white, so every color the model picks becomes its gray.
export const gray = (color: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
  return `#${Math.round(0.299 * r + 0.587 * g + 0.114 * b).toString(16).padStart(2, '0').repeat(3)}`
}
const hex = (value: unknown, fallback: string) => gray(typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback)

export function parseLook(text: string): Look | null {
  const match = text.match(/```(?:json)?\s*\n([\s\S]*?)```/)
  if (!match) return null
  let raw: Record<string, unknown>
  try { raw = JSON.parse(match[1]) } catch { return null }
  if (!raw || typeof raw !== 'object') return null
  return {
    name: String(raw.name ?? '').replace(/[^A-Za-z ]/g, '').slice(0, 30) || 'Character',
    skin: hex(raw.skin, '#f1c7a3'), hair_color: hex(raw.hair_color, '#2b2233'), eyes: hex(raw.eyes, '#3b7ddd'),
    outfit_color: hex(raw.outfit_color, '#4b3f8f'), accent: hex(raw.accent, '#f2b134'),
    ears: pick(raw.ears, EARS, 'human'), hair: pick(raw.hair, HAIR, 'short'), outfit: pick(raw.outfit, OUTFITS, 'tunic'),
    prop: pick(raw.prop, PROPS, 'none'), hood: raw.hood === true, tail: raw.tail === true,
  }
}

export function blenderScript(look: Look) {
  return `# ${look.name}: a chibi character made with Hana. Run in Blender 4 or newer.
# No window needed: blender -b -P hana-character.py -- --render character.png --glb character.glb
import bpy, bmesh, json, math, os, sys
from mathutils import Vector

LOOK = json.loads(r'''${JSON.stringify(look)}''')
${BUILDER}`
}

const BUILDER = String.raw`
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)

def linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def mat(name, hexcolor, glow=0.0, rough=0.75):
    rgb = [linear(int(hexcolor[i:i + 2], 16) / 255) for i in (1, 3, 5)] + [1.0]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb
    b.inputs["Roughness"].default_value = rough
    if glow:
        b.inputs["Emission Color"].default_value = rgb
        b.inputs["Emission Strength"].default_value = glow
    return m

skin = mat("Skin", LOOK["skin"])
hair = mat("Hair", LOOK["hair_color"])
iris = mat("Iris", LOOK["eyes"], rough=0.3)
cloth = mat("Outfit", LOOK["outfit_color"])
accent = mat("Accent", LOOK["accent"])
white = mat("White", "#f8f8f8")
dark = mat("Dark", "#141414", rough=0.3)
pink = mat("Blush", "#a3a3a3")
wood = mat("Wood", "#4c4c4c")

def finish(o, name, m, smooth=True):
    o.name = name
    o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    return o

def ball(name, at, size, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=at, rotation=rot)
    o = bpy.context.object
    o.scale = size
    return finish(o, name, m)

def cone(name, at, r1, r2, depth, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r1, radius2=r2, depth=depth, location=at, rotation=rot)
    return finish(bpy.context.object, name, m, smooth=False)

def rod(name, a, b, radius, m):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return finish(o, name, m)

HEAD = Vector((0, 0, 2.35))

def shell(name, radius, keep, m):
    """A sphere around the head with the face side cut away."""
    o = ball(name, HEAD, (1, 1, 1), m)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    for v in bm.verts:
        v.co *= radius
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co / radius)], context="VERTS")
    bm.to_mesh(o.data)
    bm.free()
    o.modifiers.new("Thick", "SOLIDIFY").thickness = 0.05
    return o

def front(x, z, lift=0.0):
    """A point on the front of the head."""
    y = -math.sqrt(max(0.0, 1 - x * x - z * z))
    return HEAD + Vector((x, y, z)) * (1 + lift)

ball("Head", HEAD, (1, 1, 1), skin)

# Face
for side in (-1, 1):
    x, z = 0.36 * side, -0.02
    turn = (0, 0, math.asin(x) * 0.9)
    ball("EyeWhite", front(x, z, -0.02), (0.22, 0.07, 0.31), white, turn)
    ball("Iris", front(x * 0.98, z - 0.02, 0.035), (0.175, 0.05, 0.27), iris, turn)
    ball("Pupil", front(x * 0.97, z - 0.01, 0.075), (0.085, 0.03, 0.15), dark, turn)
    ball("Shine", front(x * 0.97 - 0.07, z + 0.12, 0.13), (0.065, 0.02, 0.075), white, turn)
    ball("Glint", front(x * 0.97 + 0.06, z - 0.13, 0.12), (0.03, 0.015, 0.035), white, turn)
    for x0, z0, x1, z1 in ((-0.22, 0.24, -0.08, 0.32), (-0.08, 0.32, 0.1, 0.31), (0.1, 0.31, 0.24, 0.2)):
        rod("Lash", front(x + x0 * side, z + z0, 0.07), front(x + x1 * side, z + z1, 0.07), 0.034, dark)
    for i in range(3):
        bx = (0.5 + 0.07 * i) * side
        rod("Blush", front(bx, -0.37, 0.035), front(bx + 0.04 * side, -0.29, 0.035), 0.012, pink)
animal = LOOK["ears"] != "human"
if animal:
    ball("Muzzle", front(0, -0.45, -0.1), (0.25, 0.15, 0.13), white)
    ball("Nose", front(0, -0.39, 0.07), (0.05, 0.035, 0.032), dark)
    for side in (-1, 1):
        rod("Mouth", front(0, -0.49, 0.075), front(0.09 * side, -0.46, 0.075), 0.014, dark)
else:
    ball("Nose", front(0, -0.24, 0.01), (0.045, 0.045, 0.04), skin)
    ball("Mouth", front(0, -0.43, 0.005), (0.13, 0.03, 0.045), dark)

# Hair and hood: both leave the face open
if LOOK["hair"] != "none":
    low = -0.75 if LOOK["hair"] == "long" else -0.25
    shell("Hair", 1.06, lambda d: (d.y > -0.3 and d.z > low) or d.z > 0.62 or (abs(d.x) > 0.86 and d.y > -0.45 and d.z > low), hair)
    for x, long, lean in ((-0.56, 0.62, 20), (-0.3, 0.56, 30), (-0.04, 0.66, 34), (0.26, 0.5, -24), (0.52, 0.6, -20)):
        lock = cone("Bang", front(x, 0.62 - x * x * 0.3, 0.075), 0.005, 0.2, long, hair, (math.radians(-36), math.radians(lean), 0))
        lock.scale = (1, 0.3, 1)
    if LOOK["hair"] == "bun":
        ball("Bun", HEAD + Vector((0, 0.35, 1.12)), (0.38, 0.38, 0.38), hair)
    if LOOK["hair"] == "spiky":
        for x in (-0.6, -0.2, 0.2, 0.6):
            cone("Spike", HEAD + Vector((x, -0.1, 1.05 - x * x * 0.3)), 0.22, 0, 0.55, hair, (0, x * 0.8, 0))
    if LOOK["hair"] == "long":
        ball("BackHair", (0, 0.55, 1.65), (0.9, 0.4, 0.95), hair)
if LOOK["hood"]:
    shell("Hood", 1.14, lambda d: d.y > -0.34 or (d.z > 0.5 and d.y > -0.6), cloth)

# Ears sit outside the hair and hood
top = 1.14 if LOOK["hood"] else 1.02
if animal:
    for side in (-1, 1):
        tall = 1.3 if LOOK["ears"] == "bunny" else 0.8
        lean = math.radians(28 if LOOK["ears"] != "bunny" else 12) * side
        base = Vector((math.sin(lean), -0.08, math.cos(lean)))
        at = HEAD + base * (top + tall * 0.3)
        r = 0.2 if LOOK["ears"] == "bunny" else 0.4
        ear = cone("Ear", at, r, 0.02, tall, skin, (0, lean, 0))
        ear.scale = (1, 0.55, 1)
        inner = cone("InnerEar", at + Vector((0, -r * 0.42, -0.05)), r * 0.55, 0.01, tall * 0.65, pink, (0, lean, 0))
        inner.scale = (1, 0.35, 1)
elif not LOOK["hood"]:
    for side in (-1, 1):
        ball("Ear", HEAD + Vector((1.02 * side, 0, -0.1)), (0.12, 0.1, 0.18), skin)

# Body
if LOOK["outfit"] == "robe":
    cone("Robe", (0, 0, 0.8), 0.85, 0.38, 1.3, cloth)
    cone("Hem", (0, 0, 0.21), 0.88, 0.83, 0.14, accent)
else:
    hem = 0.55 if LOOK["outfit"] == "jacket" else 0.4
    cone("Torso", (0, 0, (1.45 + hem) / 2), 0.62, 0.38, 1.45 - hem, cloth)
    cone("Belt", (0, 0, hem + 0.06), 0.65, 0.63, 0.14, accent)
    for side in (-1, 1):
        rod("Leg", (0.26 * side, 0, 0.12), (0.26 * side, 0, hem + 0.05), 0.17, dark)
    if LOOK["outfit"] == "jacket":
        rod("Zip", (0, -0.62, hem + 0.12), (0, -0.4, 1.36), 0.035, accent)
for side in (-1, 1):
    ball("Foot", (0.3 * side, -0.62 if LOOK["outfit"] == "robe" else -0.1, 0.12), (0.23, 0.32, 0.14), dark)
    shoulder, hand = (0.36 * side, 0, 1.3), (0.95 * side, -0.25, 0.85)
    rod("Arm", shoulder, hand, 0.17, cloth)
    ball("Hand", hand, (0.19, 0.19, 0.19), skin)
ball("Collar", (0, -0.05, 1.4), (0.5, 0.48, 0.13), accent)

if LOOK["tail"]:
    for i in range(12):
        t = i / 11
        r = 0.16 + 0.24 * math.sin(math.pi * min(t * 0.85 + 0.05, 1))
        ball("Tail", (-0.5 - 1.15 * math.sin(t * 1.9), 0.55, 0.45 + 1.15 * t * t), (r, r, r), white if i > 8 else skin)

prop = LOOK["prop"]
if prop in ("lantern_staff", "orb_staff"):
    rod("Staff", (1.02, -0.3, 0.05), (1.38, -0.3, 2.45), 0.06, wood)
    if prop == "orb_staff":
        ball("Orb", (1.41, -0.3, 2.66), (0.25, 0.25, 0.25), mat("Orb", LOOK["accent"], glow=2.5))
    else:
        rod("Hook", (1.37, -0.3, 2.42), (1.75, -0.3, 2.42), 0.045, wood)
        rod("Chain", (1.72, -0.3, 2.42), (1.72, -0.3, 2.17), 0.02, dark)
        ball("Flame", (1.72, -0.3, 1.93), (0.19, 0.19, 0.23), mat("Flame", "#c7c7c7", glow=3.0))
        cone("LanternTop", (1.72, -0.3, 2.19), 0.27, 0.04, 0.16, dark)
        cone("LanternBase", (1.72, -0.3, 1.68), 0.2, 0.2, 0.08, dark)
elif prop == "sword":
    rod("Grip", (0.93, -0.33, 0.65), (0.99, -0.33, 1.02), 0.06, wood)
    rod("Guard", (0.8, -0.33, 1.06), (1.2, -0.33, 1.0), 0.055, accent)
    rod("Blade", (1.0, -0.33, 1.05), (1.33, -0.33, 2.4), 0.07, mat("Steel", "#d5d5d5", rough=0.25))
elif prop == "book":
    bpy.ops.mesh.primitive_cube_add(location=(0.95, -0.5, 0.95), rotation=(0, 0.2, 0.25))
    book = finish(bpy.context.object, "Book", accent, smooth=False)
    book.scale = (0.28, 0.09, 0.36)

scene = bpy.context.scene
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(cam)
cam.location = (1.6, -13.0, 3.2)
cam.data.lens = 85
cam.rotation_euler = (Vector((0.05, 0, 1.9)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
for name, energy, rot in (("Key", 2.6, (48, 0, -30)), ("Fill", 1.1, (65, 0, 50)), ("Rim", 2.0, (-45, 0, 20))):
    light = bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
    light.data.energy = energy
    light.rotation_euler = [math.radians(a) for a in rot]
    scene.collection.objects.link(light)
world = scene.world or bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.82, 0.82, 0.82, 1)
scene.view_settings.view_transform = "Standard"

# Without opening Blender:  blender -b -P hana-character.py -- --render character.png --glb character.glb
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

def option(flag):
    return os.path.abspath(args[args.index(flag) + 1]) if flag in args[:-1] else None

if option("--glb"):
    bpy.ops.export_scene.gltf(filepath=option("--glb"), export_format="GLB", export_apply=True)

# Anime look: two flat tones per color and an ink line. Done after the 3D file is saved, which keeps plain colors.
LIGHT = Vector((-0.45, -0.75, 0.5)).normalized()

def cel(m):
    b = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
    if b is None:
        return
    nodes, links = m.node_tree.nodes, m.node_tree.links
    if b.inputs["Emission Strength"].default_value > 0:
        return
    c = list(b.inputs["Base Color"].default_value)
    nodes.clear()
    geo, dot, ramp = nodes.new("ShaderNodeNewGeometry"), nodes.new("ShaderNodeVectorMath"), nodes.new("ShaderNodeValToRGB")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = LIGHT
    ramp.color_ramp.interpolation = "CONSTANT"
    first = ramp.color_ramp.elements[0]
    first.position, first.color = 0.0, (c[0] * 0.45, c[1] * 0.45, c[2] * 0.45, 1)
    lit = ramp.color_ramp.elements[1]
    lit.position, lit.color = 0.32, (c[0], c[1], c[2], 1)
    glow, out = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
    links.new(geo.outputs["Normal"], dot.inputs[0])
    links.new(dot.outputs["Value"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], glow.inputs["Color"])
    links.new(glow.outputs["Emission"], out.inputs["Surface"])

for m in list(bpy.data.materials):
    cel(m)

ink = bpy.data.materials.new("Ink")
ink.use_nodes = True
ink.use_backface_culling = True
n, l = ink.node_tree.nodes, ink.node_tree.links
n.clear()
geo, mix = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeMixShader")
line, clear, out = n.new("ShaderNodeEmission"), n.new("ShaderNodeBsdfTransparent"), n.new("ShaderNodeOutputMaterial")
line.inputs["Color"].default_value = (0.006, 0.006, 0.006, 1)
l.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
l.new(line.outputs["Emission"], mix.inputs[1])
l.new(clear.outputs["BSDF"], mix.inputs[2])
l.new(mix.outputs["Shader"], out.inputs["Surface"])

thin = ("EyeWhite", "Bang", "Iris", "Pupil", "Shine", "Glint", "Lash", "Blush", "Mouth", "Nose")
for o in list(scene.collection.all_objects):
    if o.type != "MESH" or o.name.startswith(thin):
        continue
    bpy.context.view_layer.update()
    o.data.materials.append(ink)
    edge = o.modifiers.new("Ink", "SOLIDIFY")
    edge.thickness = 0.028 / max(min(abs(v) for v in o.scale), 0.05)
    edge.offset = 1
    edge.use_flip_normals = True
    edge.material_offset = 1
    edge.show_viewport = False
if option("--render"):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.transparent_max_bounces = 64
    scene.render.resolution_x = scene.render.resolution_y = 1024
    scene.render.filepath = option("--render")
    bpy.ops.render.render(write_still=True)
`
