"""
telegram_setup.py — One-time Telegram bot setup and test.

Steps:
1. Open Telegram → search @BotFather
2. Send /newbot → follow prompts → copy the API token
3. Open your bot, send any message to it
4. Run: python telegram_setup.py YOUR_TOKEN
5. It will print your chat_id — paste both into config.json
"""

import sys, requests, json
from pathlib import Path

def get_chat_id(token: str) -> str:
    url = f"https://api.telegram.org/bot{token}/getUpdates"
    resp = requests.get(url, timeout=10).json()
    results = resp.get("result", [])
    if not results:
        print("❌ No messages found. Open your bot on Telegram and send any message, then retry.")
        return ""
    chat_id = str(results[-1]["message"]["chat"]["id"])
    print(f"✅ Chat ID found: {chat_id}")
    return chat_id

def send_test_message(token: str, chat_id: str):
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": (
            "🤖 <b>JobAgent Connected!</b>\n\n"
            "Your job application agent is now set up.\n"
            "You'll receive daily job digests here every morning.\n\n"
            "✅ Configuration successful."
        ),
        "parse_mode": "HTML"
    }
    resp = requests.post(url, json=payload, timeout=10)
    if resp.status_code == 200:
        print("✅ Test message sent to Telegram!")
    else:
        print(f"❌ Failed: {resp.text}")

def save_to_config(token: str, chat_id: str, config_path: str = "config.json"):
    if not Path(config_path).exists():
        print(f"config.json not found at {config_path}")
        return
    with open(config_path) as f:
        cfg = json.load(f)
    cfg["notifications"]["telegram_token"] = token
    cfg["notifications"]["telegram_chat_id"] = chat_id
    with open(config_path, "w") as f:
        json.dump(cfg, f, indent=2)
    print(f"✅ Saved token and chat_id to {config_path}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(0)

    token = sys.argv[1]
    print(f"🔍 Fetching chat ID for bot token: {token[:10]}...")
    chat_id = get_chat_id(token)
    if chat_id:
        send_test_message(token, chat_id)
        save_to_config(token, chat_id)
