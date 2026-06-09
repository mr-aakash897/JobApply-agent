"""
Job Application Agent v2
Uses python-jobspy for LinkedIn, Indeed, Glassdoor + custom scraper for Internshala & Naukri.
Logs to Excel and sends Telegram/Email daily digest.
"""

import json, os, time, random, logging, smtplib, requests
from datetime import datetime, date
from pathlib import Path
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
log = logging.getLogger(__name__)

load_dotenv()

EXCEL_FILE  = "job_applications.xlsx"
CONFIG_FILE = "config.json"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

# ─────────────────────────────────────────────
# CONFIG
# ─────────────────────────────────────────────
def load_config():
    config = {}
    if Path(CONFIG_FILE).exists():
        with open(CONFIG_FILE, encoding="utf-8") as f:
            config = json.load(f)

    notifications = config.get("notifications", {})
    config["notifications"] = {
        "telegram_token": os.getenv("TELEGRAM_BOT_TOKEN", notifications.get("telegram_token", "")),
        "telegram_chat_id": os.getenv("TELEGRAM_CHAT_ID", notifications.get("telegram_chat_id", "")),
        "email_from": os.getenv("EMAIL_FROM", notifications.get("email_from", "")),
        "email_to": os.getenv("EMAIL_TO", notifications.get("email_to", "")),
        "email_password": os.getenv("EMAIL_PASSWORD", notifications.get("email_password", "")),
    }
    return config

# ─────────────────────────────────────────────
# EXCEL TRACKER
# ─────────────────────────────────────────────
COLUMNS = [
    "Date Applied", "Platform", "Company", "Job Title", "Location",
    "Salary/Package", "Job URL", "Status", "Applied Via", "Notes",
    "Follow-up Date", "Response Received"
]

def init_excel():
    if Path(EXCEL_FILE).exists():
        wb = load_workbook(EXCEL_FILE)
        if "Applications" in wb.sheetnames:
            return wb
        # File exists but wrong structure — rebuild
        Path(EXCEL_FILE).unlink()

    wb = Workbook()
    ws = wb.active
    ws.title = "Applications"

    hfill   = PatternFill("solid", fgColor="1A3C5E")
    hfont   = Font(bold=True, color="FFFFFF", name="Arial", size=11)
    thin    = Side(style="thin", color="CCCCCC")
    border  = Border(left=thin, right=thin, top=thin, bottom=thin)

    for col, name in enumerate(COLUMNS, 1):
        c = ws.cell(row=1, column=col, value=name)
        c.fill, c.font, c.border = hfill, hfont, border
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    ws.row_dimensions[1].height = 30
    for i, w in enumerate([14,14,22,28,16,16,45,14,16,30,14,18], 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(COLUMNS))}1"

    # Dashboard sheet
    ds = wb.create_sheet("Dashboard")
    ds["B2"] = "Job Application Dashboard"
    ds["B2"].font = Font(bold=True, size=16, name="Arial", color="1A3C5E")
    for row, (label, formula) in enumerate([
        ("Total",     '=COUNTA(Applications!A2:A99999)'),
        ("Applied",   '=COUNTIF(Applications!H2:H99999,"Applied")'),
        ("Interview", '=COUNTIF(Applications!H2:H99999,"Interview")'),
        ("Offer",     '=COUNTIF(Applications!H2:H99999,"Offer")'),
        ("Rejected",  '=COUNTIF(Applications!H2:H99999,"Rejected")'),
        ("Pending",   '=COUNTIF(Applications!H2:H99999,"Pending")'),
    ], start=4):
        ds.cell(row, 2, label).font  = Font(bold=True, name="Arial")
        ds.cell(row, 3, formula).font = Font(name="Arial", color="0055A5")
    ds.column_dimensions["B"].width = 16
    ds.column_dimensions["C"].width = 10

    wb.save(EXCEL_FILE)
    log.info("Excel tracker initialised.")
    return wb

STATUS_COLORS = {
    "Applied":"D4EDDA","Interview":"CCE5FF",
    "Offer":"D1ECF1","Rejected":"F8D7DA","Pending":"FFF3CD"
}

def log_to_excel(job: dict, status: str = "Pending"):
    wb = init_excel()
    ws = wb["Applications"]
    row = ws.max_row + 1
    thin = Side(style="thin", color="EEEEEE")
    bdr  = Border(left=thin, right=thin, top=thin, bottom=thin)
    fill = PatternFill("solid", fgColor="F0F4F8" if row % 2 == 0 else "FFFFFF")

    values = [
        datetime.now().strftime("%Y-%m-%d"),
        job.get("platform",""),
        job.get("company",""),
        job.get("title",""),
        job.get("location",""),
        job.get("salary","Not Disclosed"),
        job.get("url",""),
        status,
        job.get("apply_method","Manual"),
        job.get("notes",""),
        "", "No"
    ]
    for col, val in enumerate(values, 1):
        c = ws.cell(row=row, column=col, value=val)
        c.font = Font(name="Arial", size=10)
        c.fill = fill
        c.border = bdr
        c.alignment = Alignment(vertical="center")

    ws.cell(row, 8).fill = PatternFill("solid", fgColor=STATUS_COLORS.get(status,"FFFFFF"))
    ws.cell(row, 8).font = Font(name="Arial", size=10, bold=True)
    ws.row_dimensions[row].height = 20
    wb.save(EXCEL_FILE)

# ─────────────────────────────────────────────
# JOBSPY — LinkedIn, Indeed, Glassdoor, Zip
# ─────────────────────────────────────────────
def search_via_jobspy(keywords: str, location: str, max_results: int = 15) -> list:
    """
    Uses python-jobspy to scrape LinkedIn, Indeed, Glassdoor simultaneously.
    Install: pip install python-jobspy
    """
    jobs = []
    try:
        from jobspy import scrape_jobs
        log.info("🔍 JobSpy scraping LinkedIn + Indeed + Glassdoor ...")

        df = scrape_jobs(
    site_name       = ["linkedin", "indeed"],
    search_term     = keywords,
    location        = "India",
    results_wanted  = max_results,
    hours_old       = 72,
    country_indeed  = "India",
    linkedin_fetch_description = False,
    verbose         = 0,
)

        if df is None or df.empty:
            log.warning("JobSpy returned no results.")
            return []

        for _, row in df.iterrows():
            salary = "Not Disclosed"
            if row.get("min_amount") and str(row["min_amount"]) not in ["nan","None",""]:
                mn = int(float(row["min_amount"]))
                mx = int(float(row["max_amount"])) if row.get("max_amount") else mn
                interval = str(row.get("interval","")).capitalize()
                salary = f"₹{mn:,} – ₹{mx:,} / {interval}"

            jobs.append({
                "platform":     str(row.get("site","")).capitalize(),
                "title":        str(row.get("title","")),
                "company":      str(row.get("company","")),
                "location":     str(row.get("location","")),
                "salary":       salary,
                "url":          str(row.get("job_url","")),
                "apply_method": f"{str(row.get('site','')).capitalize()} Portal",
                "notes":        str(row.get("description",""))[:120] if row.get("description") else "",
            })

        log.info(f"JobSpy: found {len(jobs)} jobs across LinkedIn/Indeed/Glassdoor")

    except ImportError:
        log.error("python-jobspy not installed. Run: pip install python-jobspy")
    except Exception as e:
        log.error(f"JobSpy error: {e}")

    return jobs

# ─────────────────────────────────────────────
# INTERNSHALA — custom scraper (works reliably)
# ─────────────────────────────────────────────
def search_internshala(keywords: str, max_results: int = 15) -> list:
    jobs = []
    query = "-".join(keywords.lower().split())
    urls_to_try = [
        f"https://internshala.com/jobs/{query}-jobs",
        f"https://internshala.com/jobs/fresher-jobs",
        f"https://internshala.com/jobs/computer-science-engineering-jobs",
    ]
    for url in urls_to_try:
        try:
            resp = requests.get(url, headers=HEADERS, timeout=15)
            soup = BeautifulSoup(resp.text, "html.parser")
            cards = soup.select(".individual_internship")
            if not cards:
                cards = soup.select(".internship-list-container .container")
            for card in cards[:max_results]:
                title_el   = (card.select_one(".job-internship-name") or
                              card.select_one(".profile") or
                              card.select_one("h3.heading_4_5") or
                              card.select_one("a.job-title-href"))
                company_el = (card.select_one(".company-name") or
                              card.select_one(".heading_6"))
                loc_el     = (card.select_one(".location_link") or
                              card.select_one(".locations-names") or
                              card.select_one(".row-1-item span"))
                sal_el     = (card.select_one(".stipend") or
                              card.select_one(".salary"))
                link_el    = card.select_one("a[href*='/jobs/detail']") or card.select_one("a")

                title = title_el.get_text(strip=True) if title_el else ""
                if not title or len(title) < 3:
                    continue

                jobs.append({
                    "platform":     "Internshala",
                    "title":        title,
                    "company":      company_el.get_text(strip=True) if company_el else "Unknown",
                    "location":     loc_el.get_text(strip=True) if loc_el else "India",
                    "salary":       sal_el.get_text(strip=True) if sal_el else "Not Disclosed",
                    "url":          ("https://internshala.com" + link_el["href"]
                                    if link_el and link_el.has_attr("href") else url),
                    "apply_method": "Internshala Portal",
                    "notes":        "Fresher / Entry-level",
                })
            if jobs:
                break
        except Exception as e:
            log.error(f"Internshala error ({url}): {e}")

    log.info(f"Internshala: found {len(jobs)} jobs")
    return jobs

# ─────────────────────────────────────────────
# NAUKRI — custom scraper
# ─────────────────────────────────────────────
def search_naukri(keywords: str, location: str = "Mumbai", max_results: int = 15) -> list:
    jobs = []
    naukri_headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        "Referer": "https://www.naukri.com/",
        "DNT": "1",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1",
    }
    session = requests.Session()
    session.headers.update(naukri_headers)
    # Visit homepage first to get cookies
    try:
        session.get("https://www.naukri.com", timeout=10)
        time.sleep(2)
    except:
        pass

    query = "-".join(keywords.lower().split())
    loc   = location.lower()
    urls_to_try = [
        f"https://www.naukri.com/{query}-jobs-in-{loc}",
        f"https://www.naukri.com/{query}-jobs",
        f"https://www.naukri.com/fresher-jobs-in-{loc}",
    ]
    for url in urls_to_try:
        try:
            resp = session.get(url, timeout=15)
            soup = BeautifulSoup(resp.text, "html.parser")
            cards = soup.select(".srp-jobtuple-wrapper") or soup.select(".jobTuple")
            for card in cards[:max_results]:
                title_el   = (card.select_one(".title") or card.select_one("a.title"))
                company_el = (card.select_one(".comp-name") or card.select_one(".companyInfo span"))
                loc_el     = card.select_one(".locWdth") or card.select_one(".location")
                sal_el     = card.select_one(".sal-wrap") or card.select_one(".salary")
                exp_el     = card.select_one(".expwdth")
                title = title_el.get_text(strip=True) if title_el else ""
                link  = title_el.get("href", url) if title_el and title_el.name == "a" else url
                if not title or len(title) < 3:
                    continue
                jobs.append({
                    "platform":     "Naukri",
                    "title":        title,
                    "company":      company_el.get_text(strip=True) if company_el else "Unknown",
                    "location":     loc_el.get_text(strip=True) if loc_el else location,
                    "salary":       sal_el.get_text(strip=True) if sal_el else "Not Disclosed",
                    "url":          link,
                    "apply_method": "Naukri Portal",
                    "notes":        f"Exp: {exp_el.get_text(strip=True) if exp_el else '0-1 yrs'}",
                })
            if jobs:
                break
        except Exception as e:
            log.error(f"Naukri error: {e}")
        time.sleep(random.uniform(2, 3))

    log.info(f"Naukri: found {len(jobs)} jobs")
    return jobs

# ─────────────────────────────────────────────
# RELEVANCE SCORING
# ─────────────────────────────────────────────
def score_job(job: dict, profile: dict) -> float:
    title     = job.get("title", "").lower()
    company   = job.get("company", "").lower()
    notes     = job.get("notes", "").lower()
    combined  = title + " " + notes

    target_roles = [r.lower() for r in profile.get("target_roles", [])]
    skills       = [s.lower() for s in profile.get("skills", [])]
    blacklist    = [b.lower() for b in profile.get("blacklist_companies", [])]

    if any(b in company for b in blacklist if b):
        return -1.0

    score = 0.05   # base score so all jobs pass minimum filter

    for role in target_roles:
        if role in title:
            score += 0.5
        for word in role.split():
            if len(word) > 3 and word in title:
                score += 0.1

    for skill in skills:
        if skill in combined:
            score += 0.15

    if job.get("salary") and job["salary"] not in ("Not Disclosed", "nan", ""):
        score += 0.1

    return min(round(score, 2), 1.0)

def filter_and_rank(jobs: list, profile: dict, threshold: float = 0.10) -> list:
    scored = []
    for job in jobs:
        s = score_job(job, profile)
        if s >= threshold:
            job["relevance_score"] = s
            scored.append(job)
    return sorted(scored, key=lambda x: x["relevance_score"], reverse=True)

# ─────────────────────────────────────────────
# NOTIFICATIONS
# ─────────────────────────────────────────────
def send_telegram(token: str, chat_id: str, text: str):
    # Telegram has a 4096 char limit per message — split if needed
    chunks = [text[i:i+4000] for i in range(0, len(text), 4000)]
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    for chunk in chunks:
        try:
            r = requests.post(url, json={"chat_id": chat_id, "text": chunk, "parse_mode": "HTML"}, timeout=10)
            if r.status_code != 200:
                log.error(f"Telegram error: {r.text}")
            time.sleep(0.5)
        except Exception as e:
            log.error(f"Telegram send failed: {e}")
    log.info("Telegram digest sent.")

def send_email(cfg: dict, subject: str, body: str):
    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"]    = cfg["email_from"]
        msg["To"]      = cfg["email_to"]
        msg.attach(MIMEText(body, "html"))
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as s:
            s.login(cfg["email_from"], cfg["email_password"])
            s.sendmail(cfg["email_from"], cfg["email_to"], msg.as_string())
        log.info("Email digest sent.")
    except Exception as e:
        log.error(f"Email failed: {e}")

def build_report(jobs: list) -> str:
    today = date.today().strftime("%B %d, %Y")
    lines = [f"<b>📋 Daily Job Report — {today}</b>",
             f"Found <b>{len(jobs)}</b> relevant jobs today.\n"]
    for i, j in enumerate(jobs[:20], 1):
        icon = "🟢" if j.get("relevance_score", 0) >= 0.5 else "🟡"
        lines.append(
            f"{icon} <b>{i}. {j['title']}</b>\n"
            f"   🏢 {j['company']}  |  📍 {j['location']}\n"
            f"   💰 {j.get('salary','N/A')}  |  🌐 {j['platform']}\n"
            f"   🔗 <a href='{j['url']}'>Apply Here</a>\n"
        )
    lines.append("<i>All jobs logged to job_applications.xlsx ✅</i>")
    return "\n".join(lines)

# ─────────────────────────────────────────────
# MAIN AGENT
# ─────────────────────────────────────────────
def run_agent(config: dict = None):
    if config is None:
        config = load_config()
    if not Path(CONFIG_FILE).exists():
        log.info("config.json not found; using defaults plus values from .env and the current environment.")

    profile          = config.get("profile", {})
    keywords         = profile.get("search_keywords", "software engineer fresher")
    location         = profile.get("location", "Mumbai")
    max_per_platform = int(config.get("max_per_platform", 15))
    platforms        = [p.lower() for p in config.get("platforms",
                        ["linkedin","indeed","glassdoor","naukri","internshala"])]

    log.info("🚀 Job Agent started")
    init_excel()

    all_jobs = []

    # ── JobSpy handles LinkedIn + Indeed + Glassdoor together ──
    jobspy_sites = [p for p in platforms if p in ("linkedin","indeed","glassdoor","zip_recruiter")]
    if jobspy_sites:
        all_jobs += search_via_jobspy(keywords, location + ", India", max_per_platform)
        time.sleep(random.uniform(2, 3))

    # ── Naukri ──
    if "naukri" in platforms:
        all_jobs += search_naukri(keywords, location, max_per_platform)
        time.sleep(random.uniform(2, 3))

    # ── Internshala ──
    if "internshala" in platforms:
        all_jobs += search_internshala(keywords, max_per_platform)

    log.info(f"Total raw jobs fetched: {len(all_jobs)}")

    # Deduplicate by URL
    seen, unique = set(), []
    for j in all_jobs:
        key = j.get("url","").strip().split("?")[0]
        if key and key not in seen:
            seen.add(key)
            unique.append(j)

    # Score & filter
    ranked = filter_and_rank(unique, profile, threshold=0.05)
    log.info(f"Relevant jobs after scoring: {len(ranked)}")

    # Log to Excel
    status = "Applied" if config.get("auto_log_as_applied") else "Pending"
    for job in ranked:
        log_to_excel(job, status=status)

    # Notify
    report = build_report(ranked)
    notify = config.get("notifications", {})

    if notify.get("telegram_token") not in (None, "", "YOUR_BOT_TOKEN_HERE"):
        send_telegram(notify["telegram_token"], notify["telegram_chat_id"], report)

    if notify.get("email_from") and notify.get("email_password"):
        send_email(notify, f"Job Report — {date.today()}", report.replace("\n","<br>"))

    log.info(f"✅ Done! {len(ranked)} jobs logged to {EXCEL_FILE}")
    return ranked

if __name__ == "__main__":
    run_agent()