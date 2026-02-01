import os
import subprocess
import sys
import time

def main():
    print("🚀 Starting JavaScript Bridge for Python Hosting...")
    
    js_file = "index.js"
    
    if not os.path.exists(js_file):
        print(f"❌ Error: {js_file} not found!")
        sys.exit(1)
    
    # Check if node is installed
    try:
        subprocess.run(["node", "--version"], check=True, capture_output=True)
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("❌ Error: Node.js is not installed on this server.")
        print("This bot requires a Node.js environment to run.")
        sys.exit(1)

    try:
        # Check if node_modules exists, if not run npm install
        if not os.path.exists("node_modules"):
            print("📦 node_modules not found. Installing dependencies...")
            subprocess.run(["npm", "install"], check=True)
        
        # Execute the node process and keep it running
        print(f"📡 Launching {js_file}...")
        
        # Using Popen to keep the process alive and capture output in real-time
        process = subprocess.Popen(["node", js_file], 
                                 stdout=sys.stdout, 
                                 stderr=sys.stderr)
        
        # Wait for the process to finish
        process.wait()
        
    except subprocess.CalledProcessError as e:
        print(f"❌ Process failed with error: {e}")
        sys.exit(1)
    except KeyboardInterrupt:
        print("\n🛑 Stopping bot...")
        sys.exit(0)
    except Exception as e:
        print(f"❌ An unexpected error occurred: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
