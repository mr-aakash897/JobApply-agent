# ⚡ JobAgent

JobAgent is a Python automation tool that searches job boards, scores relevant roles, logs them into Excel, and sends a daily digest through Telegram or email.

## What it does

- Scrapes jobs from LinkedIn, Indeed, Glassdoor, Naukri, and Internshala.
- Scores and filters roles based on your profile keywords and target roles.
- Logs selected jobs into `job_applications.xlsx`.
- Sends a formatted daily report through Telegram or email.
- Parses a resume to help populate your profile settings.
- Runs once on demand or on a daily schedule.

## Project files

```text
job_agent.py          Main job search, scoring, logging, and notification flow
scheduler.py          Daily scheduler that runs the agent at a configured time
resume_parser.py      Resume text/PDF parser that updates profile fields
telegram_setup.py     Telegram bot setup helper for token and chat ID
config.example.json   Safe starter config you can copy to config.json
requirements.txt      Python dependencies
README.md             Project overview and setup guide
```

## Requirements

- Python 3.10 or newer
- A resume file if you want to auto-fill profile details
- Telegram bot credentials or email credentials if you want notifications

## Setup

1. Install the dependencies.

```bash
pip install -r requirements.txt
```

2. Copy the example config and edit it for your profile.

```bash
copy config.example.json config.json
```

3. Optional: parse your resume to update search keywords and target roles.

```bash
python resume_parser.py your_resume.pdf
```

4. Optional: configure Telegram notifications.

```bash
python telegram_setup.py YOUR_BOT_TOKEN
```

If you prefer email, fill in the `notifications` section in `config.json`.

## Run the agent

Run once immediately:

```bash
python job_agent.py
```

Run daily with the scheduler:

```bash
python scheduler.py
```

## Configuration

The main settings live in `config.json`:

- `profile.search_keywords` controls what the agent searches for.
- `profile.target_roles` defines the roles used for scoring.
- `platforms` selects which job boards to query.
- `max_per_platform` caps results pulled from each source.
- `schedule_time` sets the daily run time.
- `notifications` stores Telegram or email delivery settings.

## Output

- `job_applications.xlsx` is created automatically on first run.
- The workbook includes an Applications sheet and a Dashboard sheet.
- Job status can be updated manually after you apply or hear back.

## Notes for GitHub

- `config.json` is ignored by git because it may contain private tokens.
- `job_applications.xlsx` is generated locally and should not be committed.
- Use `config.example.json` as the public starter template for new installs.

## Future improvements

- Selenium-based auto-apply flows for supported platforms
- Cover letter generation
- Email response tracking
- Calendar-based interview scheduling
