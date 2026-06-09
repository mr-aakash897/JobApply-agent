"""
resume_parser.py — Extract keywords and skills from your resume PDF/text
to automatically populate config.json profile section.
"""
import re, json
from pathlib import Path

SKILL_KEYWORDS = [
    # Languages
    "python", "java", "javascript", "typescript", "c++", "c#", "go", "rust", "kotlin", "swift",
    "php", "ruby", "r", "matlab", "scala", "dart", "bash", "sql",
    # Web
    "react", "angular", "vue", "node.js", "nodejs", "express", "django", "flask", "fastapi",
    "html", "css", "tailwind", "bootstrap", "next.js", "nextjs",
    # Data / AI
    "machine learning", "deep learning", "nlp", "computer vision", "tensorflow", "pytorch",
    "scikit-learn", "pandas", "numpy", "matplotlib", "keras", "openai", "langchain",
    # Cloud / DevOps
    "aws", "azure", "gcp", "docker", "kubernetes", "ci/cd", "jenkins", "github actions",
    "terraform", "linux", "git",
    # Databases
    "mysql", "postgresql", "mongodb", "redis", "sqlite", "oracle", "firebase", "supabase",
    # Others
    "rest api", "graphql", "microservices", "agile", "scrum", "figma", "selenium", "playwright",
]

ROLE_KEYWORDS = [
    "software engineer", "software developer", "web developer", "backend developer",
    "frontend developer", "full stack developer", "fullstack developer", "data scientist",
    "data analyst", "ml engineer", "devops engineer", "cloud engineer", "mobile developer",
    "ios developer", "android developer", "python developer", "java developer",
    "it engineer", "system engineer", "network engineer", "cybersecurity analyst",
]

def extract_from_text(text: str) -> dict:
    text_lower = text.lower()
    found_skills = [s for s in SKILL_KEYWORDS if s in text_lower]
    found_roles = [r for r in ROLE_KEYWORDS if r in text_lower]

    # Extract email
    email_match = re.search(r'[\w.+-]+@[\w-]+\.[a-z]{2,}', text)
    email = email_match.group(0) if email_match else ""

    # Extract name (first non-empty line usually)
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    name = lines[0] if lines else ""

    # Extract CGPA
    cgpa_match = re.search(r'(?:cgpa|gpa)[:\s]*([0-9.]+)', text_lower)
    cgpa = cgpa_match.group(1) if cgpa_match else ""

    return {
        "name": name,
        "email": email,
        "cgpa": cgpa,
        "skills": found_skills,
        "likely_roles": found_roles,
        "search_keywords": " ".join(found_skills[:4]) + " fresher" if found_skills else "software engineer fresher",
    }

def parse_resume_txt(filepath: str) -> dict:
    path = Path(filepath)
    if not path.exists():
        print(f"File not found: {filepath}")
        return {}
    text = path.read_text(encoding="utf-8", errors="ignore")
    return extract_from_text(text)

def parse_resume_pdf(filepath: str) -> dict:
    try:
        import pdfplumber
        with pdfplumber.open(filepath) as pdf:
            text = "\n".join(page.extract_text() or "" for page in pdf.pages)
        return extract_from_text(text)
    except ImportError:
        print("Install pdfplumber: pip install pdfplumber")
        return {}

def auto_update_config(resume_path: str, config_path: str = "config.json"):
    """Parse resume and auto-populate the config.json profile section."""
    ext = Path(resume_path).suffix.lower()
    if ext == ".pdf":
        data = parse_resume_pdf(resume_path)
    else:
        data = parse_resume_txt(resume_path)

    if not data:
        print("Could not parse resume.")
        return

    with open(config_path) as f:
        config = json.load(f)

    config["profile"]["name"] = data.get("name", config["profile"]["name"])
    if data.get("skills"):
        config["profile"]["skills"] = data["skills"]
    if data.get("likely_roles"):
        config["profile"]["target_roles"] = data["likely_roles"]
    if data.get("search_keywords"):
        config["profile"]["search_keywords"] = data["search_keywords"]

    with open(config_path, "w") as f:
        json.dump(config, f, indent=2)

    print(f"✅ Config updated from resume.")
    print(f"   Skills found    : {', '.join(data.get('skills', [])[:8])}")
    print(f"   Target roles    : {', '.join(data.get('likely_roles', [])[:4])}")
    print(f"   Search keywords : {data.get('search_keywords')}")
    return data

if __name__ == "__main__":
    import sys
    if len(sys.argv) < 2:
        print("Usage: python resume_parser.py resume.pdf")
    else:
        auto_update_config(sys.argv[1])
