import unittest

from flask import Flask


class MessageCodesTests(unittest.TestCase):
    def test_err_includes_code_message_and_success_false(self):
        from api.message_codes import err, MSG07_CONFLICT_DUPLICATE

        app = Flask(__name__)
        with app.test_request_context():
            resp, status = err(MSG07_CONFLICT_DUPLICATE, "Duplicate", 409, details={"field": "x"})
            payload = resp.get_json()
            self.assertEqual(status, 409)
            self.assertFalse(payload["success"])
            self.assertEqual(payload["code"], "MSG07")
            self.assertEqual(payload["message"], "Duplicate")
            self.assertEqual(payload["details"]["field"], "x")

    def test_ok_can_include_code(self):
        from api.message_codes import ok

        app = Flask(__name__)
        with app.test_request_context():
            resp, status = ok(data={"a": 1}, message="OK", code="MSG01", status_code=200)
            payload = resp.get_json()
            self.assertEqual(status, 200)
            self.assertTrue(payload["success"])
            self.assertEqual(payload["code"], "MSG01")
            self.assertEqual(payload["data"]["a"], 1)


if __name__ == "__main__":
    unittest.main()

