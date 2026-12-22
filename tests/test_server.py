import io,json,os,unittest
from unittest.mock import patch
from server import review_gemini,configured
class TestProvider(unittest.TestCase):
    def test_no_key(self):
        with patch.dict(os.environ,{},clear=True):
            self.assertFalse(configured())
            with self.assertRaises(ValueError):review_gemini("test")
    def test_provider_handling(self):
        def fake(req,timeout):
            self.assertIn("generateContent",req.full_url)
            self.assertEqual(req.headers["X-goog-api-key"],"test-key")
            self.assertEqual(json.loads(req.data)["contents"][0]["parts"][0]["text"],"review this")
            return io.BytesIO(json.dumps({"candidates":[{"content":{"parts":[{"text":"Example review"}]}}]}).encode())
        with patch.dict(os.environ,{"GEMINI_API_KEY":"test-key","GEMINI_MODEL":"example-model"},clear=True):
            self.assertEqual(review_gemini("review this",opener=fake),"Example review")
    def test_invalid_model(self):
        with patch.dict(os.environ,{"GEMINI_API_KEY":"test-key","GEMINI_MODEL":"../invalid"},clear=True):
            self.assertFalse(configured())
if __name__=="__main__":unittest.main()
