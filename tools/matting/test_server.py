import unittest
import http.client
import threading
import json
from http.server import HTTPServer
from unittest.mock import patch
from server import allowed_origin, Handler


class OriginTests(unittest.TestCase):
    def test_loopback(self):
        self.assertTrue(allowed_origin("http://localhost:5173"))
        self.assertTrue(allowed_origin("http://127.0.0.1:5188"))

    def test_rejects_external_and_missing(self):
        for origin in (None, "null", "https://example.com", "http://localhost.example:5173"):
            self.assertFalse(allowed_origin(origin))

    def test_bridge_validates_requests(self):
        httpd = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            health = http.client.HTTPConnection("127.0.0.1", httpd.server_port)
            health.request("GET", "/health", headers={"Host": "127.0.0.1:8765"})
            response = health.getresponse()
            self.assertEqual(json.loads(response.read())["service"], "ai-stylist-matting")
            health.close()
            with patch("server.process_image", return_value=b"png-result") as process:
                conn = http.client.HTTPConnection("127.0.0.1", httpd.server_port)
                headers = {"Host": "127.0.0.1:8765", "Origin": "http://localhost:5173",
                           "Content-Type": "application/octet-stream"}
                conn.request("POST", "/matting?target=pants", b"image", headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader("Access-Control-Allow-Origin"), headers["Origin"])
                self.assertEqual(response.read(), b"png-result")
                process.assert_called_once_with(b"image", "pants")
                conn.close()
                conn = http.client.HTTPConnection("127.0.0.1", httpd.server_port)
                headers["Origin"] = "https://example.com"
                conn.request("POST", "/matting", b"image", headers)
                self.assertEqual(conn.getresponse().status, 403)
                conn.close()
        finally:
            httpd.shutdown()
            thread.join()
            httpd.server_close()

    def test_local_analysis_endpoint(self):
        httpd = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            with patch("wardrobe_analysis.analyze_image", return_value={"name": "Áo trắng", "category": "Áo", "color": "Trắng", "style": ""}) as analyze:
                conn = http.client.HTTPConnection("127.0.0.1", httpd.server_port)
                headers = {"Host": "127.0.0.1:8765", "Origin": "http://localhost:5173",
                           "Content-Type": "application/octet-stream"}
                conn.request("POST", "/analyze?target=upper", b"image", headers)
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read())["color"], "Trắng")
                analyze.assert_called_once_with(b"image", "upper")
                conn.close()
        finally:
            httpd.shutdown()
            thread.join()
            httpd.server_close()


if __name__ == "__main__":
    unittest.main()
