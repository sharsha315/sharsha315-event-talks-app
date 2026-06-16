# BigQuery Release Notes Dashboard & X (Twitter) Composer

A sleek, responsive developer dashboard built using Python Flask, vanilla HTML5, CSS3, and JavaScript. The application fetches the official Google Cloud BigQuery Release Notes feed, categorizes updates, and provides a built-in Twitter Composer to draft and share updates directly on X (Twitter).

## 🚀 Features

- **Ingestion & Caching**: Fetches the official Google Cloud Atom XML feed and parses it using ElementTree. Leverages in-memory server-side caching (10-minute TTL) to optimize loading speeds.
- **Dynamic Classification**: Automatically categorizes release notes into **Features** (`🚀`), **Changes & Fixes** (`🔧`), and **Deprecations** (`⚠️`) using client-side HTML header text inspection.
- **Real-Time Search & Filtering**: Filter release notes instantaneously by typing keywords or clicking category buttons on the sidebar.
- **Modern Dark UI**: Features a custom-styled dark theme incorporating glassmorphism, responsive columns, skeleton loaders, and tailored styling for feed HTML elements (including tables, bullet lists, links, and code snippets).
- **Interactive X (Twitter) Composer**: 
  - Auto-drafts a punchy tweet from the selected update, including emojis, summary text, and official links.
  - Implements interactive tag helper buttons.
  - Features a circular progress ring character tracker (enforces Twitter's 280-character limit).
  - Integrates with the X Web Intent API to share drafts in one click.

---

## 🛠️ Tech Stack

- **Backend**: Python 3.14+, Flask, Requests
- **Frontend**: HTML5, Vanilla CSS3 (Custom Grid/Variables), Vanilla JavaScript (ES6)
- **Icons**: Lucide Icons CDN
- **Fonts**: Outfit, Inter, JetBrains Mono (Google Fonts)

---

## 📁 Repository Structure

```text
├── app.py                  # Flask web server, API endpoint, XML parsing & cache
├── requirements.txt        # Python package dependencies
├── README.md               # Project documentation (this file)
├── .gitignore              # Git ignore rules for python, IDE, and environments
├── templates/
│   └── index.html          # HTML5 dashboard layout and elements structure
└── static/
    ├── style.css           # Premium dark-theme stylesheet and animations
    └── app.js              # State manager, AJAX handlers, filters, and composer
```

---

## ⚙️ Setup and Installation

Follow these steps to run the application locally on your machine.

### Prerequisites
- Python 3.8 or higher installed on your system.
- Git (optional, for version control).

### Step 1: Clone or Open the Workspace
Open a terminal in the project directory:
```bash
cd bq-releases-notes
```

### Step 2: Set Up a Virtual Environment
Create and activate a Python virtual environment to keep dependencies isolated:

**On Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

**On Windows (Command Prompt):**
```cmd
python -m venv .venv
.venv\Scripts\activate.bat
```

**On macOS/Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
```

### Step 3: Install Dependencies
Install the required packages using pip:
```bash
pip install -r requirements.txt
```

### Step 4: Run the Application
Start the Flask development server:
```bash
python app.py
```

Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📖 How It Works Under the Hood

### 1. In-Memory Server Caching
In [app.py](file:///C:/Users/shars/agy2-projects/agy-cli-projects/bq-releases-notes/app.py), a global dictionary holds parsed releases:
- When a user loads the app, the server checks if the feed has been fetched in the last 10 minutes.
- If yes, it loads data from memory.
- If no, it pulls fresh XML, parses it, and updates the cache.
- Clicking the **Refresh** button forces a network bypass (`/api/releases?refresh=true`) to fetch fresh notes immediately.

### 2. Client-Side Parsing & Tagging
In [static/app.js](file:///C:/Users/shars/agy2-projects/agy-cli-projects/bq-releases-notes/static/app.js), the frontend analyzes the HTML snippet within each release entry to dynamically append categories. If `<h3>Feature</h3>` is found, the card receives a `Feature` badge. This keeps the backend lightweight and flexible.

### 3. Tweet Character Math
Twitter uses a 280-character limit. The progress circle computes the percentage of used characters and changes colors:
- Blue: `< 240` characters
- Yellow: `240 - 279` characters
- Red: `280+` characters (disables post button)

The calculation matches the SVG `stroke-dashoffset` dynamically using the formula:
$$\text{Stroke Offset} = \text{Circumference} - \left(\frac{\text{Char Count}}{280} \times \text{Circumference}\right)$$
