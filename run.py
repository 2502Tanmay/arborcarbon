"""Start the AI service (8001) and the backend + web app (8080). Usage: python run.py [--demo]"""
import os, subprocess, sys, time, urllib.request, webbrowser
HERE = os.path.dirname(os.path.abspath(__file__))
def up(url):
    try: urllib.request.urlopen(url, timeout=1); return True
    except Exception: return False
def main():
    procs = [subprocess.Popen([sys.executable, os.path.join(HERE, "ai-service-python", "server.py")]),
             subprocess.Popen([sys.executable, os.path.join(HERE, "backend", "server.py")])]
    for _ in range(50):
        if up("http://127.0.0.1:8080/api/health") and up("http://127.0.0.1:8001/health"): break
        time.sleep(.2)
    else: print("Services did not start - check the messages above."); [p.terminate() for p in procs]; return
    if "--demo" in sys.argv: subprocess.call([sys.executable, os.path.join(HERE, "seed_demo.py")])
    print("\nOpen http://localhost:8080   |   login: admin@utc.local / Admin@123 (change it in Settings)\nPress Ctrl+C to stop.")
    if "--no-browser" not in sys.argv: webbrowser.open("http://localhost:8080")
    try:
        while all(p.poll() is None for p in procs): time.sleep(1)
    except KeyboardInterrupt: pass
    finally: [p.terminate() for p in procs]
if __name__ == "__main__": main()
