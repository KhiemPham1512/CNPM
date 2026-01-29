import os
from supabase import create_client, Client
from dotenv import load_dotenv
from pathlib import Path

# Load .env
BASE_DIR = Path(__file__).resolve().parent.parent # backend/src/
ENV_PATH = BASE_DIR / ".env"
load_dotenv(dotenv_path=ENV_PATH)

url = os.environ.get("SUPABASE_URL")
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
bucket_name = os.environ.get("SUPABASE_BUCKET", "syllabus-files")

print(f"URL: {url}")
print(f"Key (masked): {key[:10]}...{key[-10:]}")
print(f"Bucket: {bucket_name}")

def test_storage():
    try:
        supabase: Client = create_client(url, key)
        
        print("\nListing buckets...")
        buckets = supabase.storage.list_buckets()
        print(f"Buckets found: {[b.name for b in buckets]}")
        
        target_bucket_exists = any(b.name == bucket_name for b in buckets)
        if not target_bucket_exists:
            print(f"❌ Error: Bucket '{bucket_name}' NOT found!")
            return
            
        print(f"✅ Bucket '{bucket_name}' found.")
        
        print(f"\nListing files in '{bucket_name}'...")
        files = supabase.storage.from_(bucket_name).list()
        print(f"Files: {[f['name'] for f in files]}")
        
    except Exception as e:
        print(f"❌ Exception: {e}")

if __name__ == "__main__":
    if not url or not key:
        print("❌ Error: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set in .env")
    else:
        test_storage()
