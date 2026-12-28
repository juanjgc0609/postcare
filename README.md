# PostCare

Post-operative follow-up platform for a surgical clinic. Patients answer a short daily symptom questionnaire through a chat, can send photos of their wound, receive medication and appointment reminders and raise an SOS alert. The clinical team works from a triage board that ranks patients by risk (red, amber, green), reviews each patient's timeline and alerts, assigns follow-up protocols, admits new patients and reads compliance reports.

## Features

- **Patient chat:** identity check by document number, daily questionnaire driven by the protocol of the surgery, wound photo upload (JPG or PNG, up to 10 MB), care tips menu (type "Menú"), medication reminders, appointment confirmation and an assistant answer service backed by a language model.
- **SOS:** one-tap emergency alert with a false-alarm cancel window.
- **Clinical dashboard:** triage board with red patients first, alert resolution with notes, patient timeline with filters and cursor pagination, medication and appointment management, and a catalogue of follow-up protocols with their questions.
- **Roles:** clinician, admissions, quality lead and administrator, each limited to its own views and patients.
- **Security:** password hashing, role checks on every endpoint, and clinical sessions that expire after 30 minutes of inactivity.

## Stack

| Layer | Technology |
|---|---|
| Backend | Python, Flask, Flask-SQLAlchemy, Flask-Login, Flask-Migrate (Alembic), APScheduler |
| Database | SQLite by default, any SQLAlchemy URL through `DATABASE_URL` |
| Frontend | React 19, React Router 7, Vite, Tailwind CSS |
| Assistant | Groq API (`llama-3.3-70b-versatile`), optional |

## Running it

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate            # on Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                # then set SECRET_KEY and, optionally, GROQ_API_KEY
python reset.py                     # creates the database and loads the demo scenario
python run.py                       # http://localhost:5001
```

`python reset.py --empty` creates the schema with users and protocols only. The demo users and their passwords are defined in `backend/app/seed.py`; they are for local use only.

### Frontend

```bash
cd frontend
npm install
npm run dev                         # http://localhost:5173, proxies /api to the backend
```

### Tests

```bash
cd backend
pip install pytest
python -m pytest tests
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `SECRET_KEY` | development value | Signs the session cookie; set a random value outside development |
| `DATABASE_URL` | `sqlite:///postquirurgico.db` | Database connection |
| `GROQ_API_KEY` | none | Enables the chat assistant |
| `SESSION_TIMEOUT_MINUTES` | 30 | Inactivity limit for clinical sessions |
| `ENABLE_SCHEDULER` | 1 | Medication and appointment reminder jobs |
| `UPLOAD_FOLDER` | `backend/uploads` | Storage for wound photos |

## Team

Juan José Gordillo, Juan Pablo Zambrano and Heiner1905.
