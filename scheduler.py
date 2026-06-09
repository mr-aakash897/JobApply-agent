"""
Scheduler — runs the job agent daily at configured time.
Run this as a background process: python scheduler.py &
"""
import schedule, time, logging
from job_agent import run_agent, load_config

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
log = logging.getLogger(__name__)

def daily_job():
    log.info("⏰ Scheduled job run starting...")
    cfg = load_config()
    run_agent(cfg)

def start_scheduler():
    cfg = load_config()
    run_time = cfg.get("schedule_time", "09:00")
    log.info(f"📅 Scheduler started. Will run daily at {run_time}")
    schedule.every().day.at(run_time).do(daily_job)
    while True:
        schedule.run_pending()
        time.sleep(60)

if __name__ == "__main__":
    # Run once immediately, then schedule
    log.info("Running once immediately on start...")
    daily_job()
    start_scheduler()
