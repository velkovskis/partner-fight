"""Run: python3 -m unittest faces/test_snap.py   (from repo root) -- needs only Pillow."""
import subprocess, sys, tempfile, unittest
from pathlib import Path
from PIL import Image, ImageDraw

SNAP = Path(__file__).resolve().parent / "snap"


class SnapTest(unittest.TestCase):
    def test_snap_gives_small_palette_locked_transparent_portrait(self):
        with tempfile.TemporaryDirectory() as d:
            src = Path(d) / "in.png"
            im = Image.new("RGB", (512, 512), (240, 240, 240))  # flat background
            dr = ImageDraw.Draw(im)
            dr.ellipse((100, 60, 412, 460), fill=(200, 140, 110))
            for i in range(0, 312, 3):  # gradient noise a quantiser must flatten
                dr.line((100 + i, 200, 100 + i, 300), fill=(20 + i // 3, 60, 200 - i // 3))
            im.save(src)
            subprocess.run([sys.executable, str(SNAP), str(src), "--colors", "6"], check=True, capture_output=True)
            out = Image.open(Path(d) / "in-portrait.png")
            self.assertEqual(max(out.size), 48)
            self.assertEqual(out.getpixel((0, 0))[3], 0, "background must be transparent")
            self.assertEqual(out.getpixel((24, 24))[3], 255)
            opaque = {p[:3] for p in out.getdata() if p[3]}
            self.assertLessEqual(len(opaque), 6)
            self.assertEqual({p[3] for p in out.getdata()}, {0, 255})
            self.assertEqual(Image.open(Path(d) / "in-portrait-x8.png").size, (out.width * 8, out.height * 8))

    def test_magenta_background_is_removed(self):
        for bg in ((255, 0, 255), (250, 5, 250)):
            with tempfile.TemporaryDirectory() as d:
                src = Path(d) / "in.png"
                im = Image.new("RGB", (256, 256), bg)
                ImageDraw.Draw(im).ellipse((60, 40, 200, 220), fill=(200, 140, 110))
                im.save(src)
                subprocess.run([sys.executable, str(SNAP), str(src)], check=True, capture_output=True)
                out = Image.open(Path(d) / "in-portrait.png")
                self.assertEqual(out.getpixel((0, 0))[3], 0, f"{bg} background must be transparent")

    def test_picture_pixels_equal_to_the_fill_key_stay_opaque(self):
        with tempfile.TemporaryDirectory() as d:
            src = Path(d) / "in.png"
            im = Image.new("RGB", (256, 256), (240, 240, 240))
            ImageDraw.Draw(im).ellipse((60, 40, 200, 220), fill=(255, 0, 255))  # magenta subject
            im.save(src)
            subprocess.run([sys.executable, str(SNAP), str(src)], check=True, capture_output=True)
            self.assertEqual(Image.open(Path(d) / "in-portrait.png").getpixel((24, 24))[3], 255)


if __name__ == "__main__":
    unittest.main()
