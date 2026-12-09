"""Run: python3 -m unittest tools/test_skins.py   (from repo root) -- needs only Pillow, no Pozac files."""
import sys, unittest
from pathlib import Path
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import skins

SKIRT_C = skins.hexc("4f799c")
JACKET_C = skins.hexc("c01126")
HAIR_C = skins.hexc("a83e1e")


def frame(paint):
    im = Image.new("RGBA", (skins.CELL, skins.CELL))
    px = im.load()
    paint(px)
    return im


def rect(px, x0, y0, x1, y1, c):
    for y in range(y0, y1):
        for x in range(x0, x1):
            px[x, y] = c + (255,)


class SkinsTest(unittest.TestCase):
    def test_shared_dark_colour_goes_to_hair_or_jacket_by_region(self):
        def paint(px):
            rect(px, 10, 10, 20, 20, HAIR_C)
            rect(px, 10, 20, 20, 30, JACKET_C)
            px[15, 14] = skins.HAIR_DARK + (255,)  # inside the hair
            px[15, 26] = skins.HAIR_DARK + (255,)  # inside the jacket
        out = skins.recolour_noche(frame(paint)).load()
        self.assertEqual(out[15, 14][:3], skins.hexc(skins.BLOND["dark"]))
        self.assertEqual(out[15, 26][:3], skins.REGION_COLOUR["jacket"])

    def test_flowers_ride_with_the_skirt(self):
        def skirt(dx, dy):
            return frame(lambda px: rect(px, 30 + dx, 40 + dy, 50 + dx, 52 + dy, SKIRT_C))
        flowers = skins.flower_pixels(skirt(0, 0))
        self.assertTrue(flowers)
        shifted = skins.flower_pixels(skirt(3, 2))
        self.assertEqual(sorted((x + 3, y + 2) for x, y in flowers), sorted(shifted))

    def test_crop_top_and_boots_share_colours_but_split_by_region(self):
        def paint(px):
            rect(px, 20, 20, 32, 30, JACKET_C)
            rect(px, 24, 22, 28, 28, skins.INK)  # black crop top inside the jacket
            rect(px, 24, 80, 32, 90, skins.hexc("414243"))  # boots on the ground, nothing around
        out = skins.recolour_noche(frame(paint)).load()
        self.assertEqual(out[25, 24][:3], skins.hexc("f2f2fa"))
        self.assertEqual(out[26, 85][:3], skins.BOOT[skins.hexc("414243")])

    def test_crop_top_stays_crop_top_when_the_fighter_lies_down(self):
        def paint(px):
            rect(px, 10, 80, 50, 92, JACKET_C)  # a body lying at the bottom of the cell, wider than tall
            rect(px, 20, 85, 26, 90, skins.INK)  # crop top, within the boot zone of the bottom edge
        out = skins.recolour_noche(frame(paint)).load()
        self.assertEqual(out[22, 87][:3], skins.hexc("f2f2fa"))


if __name__ == "__main__":
    unittest.main()
