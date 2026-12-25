import io
import unittest
from unittest.mock import patch
from PIL import Image
from wardrobe_analysis import analyze_image, dominant_color


class AnalysisTests(unittest.TestCase):
    def test_transparency_does_not_count_as_black(self):
        image = Image.new("RGBA", (100, 100))
        image.paste((240, 240, 240, 255), (30, 30, 70, 70))
        self.assertEqual(dominant_color(image), "Trắng")

    def test_fallback_is_editable_when_detector_unavailable(self):
        image = Image.new("RGBA", (30, 30), (200, 20, 20, 255))
        data = io.BytesIO()
        image.save(data, "PNG")
        with patch.dict("os.environ", {"STYLIST_MATTING_MODELS": "missing-model-directory"}):
            result = analyze_image(data.getvalue(), "pants")
        self.assertEqual(result["category"], "Quần / váy")
        self.assertEqual(result["color"], "Đỏ")
        self.assertTrue(result["name"].startswith("Quần"))


if __name__ == "__main__":
    unittest.main()
