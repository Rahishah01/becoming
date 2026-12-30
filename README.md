# becoming. 🌱

> Your future is a world to explore.

**An interactive, gamified vision board that turns
personal aspirations into a journey of growth.**

🌐 [Explore the live application](https://becoming-5jdb.onrender.com)

## About Becoming

Traditional vision boards help us visualize our goals,
but they often remain static throughout the year.

Becoming reimagines the vision board as an interactive
world where users can explore their aspirations, track
milestones, collect memories, and celebrate their
personal growth over time.

Each year is a new world. Every goal is a destination.

## Features

- 🗺️ Interactive vision maps
- 🎯 Personalized goals and milestone tracking
- 📷 Inspiration photographs and achievement memories
- ✨ Replace aspirations with real-life achievements
- 🔐 Google authentication and private user worlds
- 🎉 Annual Year Wrapped experience
- 📄 PDF exports and shareable vision cards
- 🔒 Future worlds unlock annually
- 🌱 Carry unfinished goals into the next year
- 👀 Interactive public demo without registration

## How It Works

1. Explore the public example world.
2. Sign in with Google to create your own world.
3. Define your visions and break them into milestones.
4. Add inspiration photographs.
5. Track progress and capture real memories.
6. Reflect on your journey through Year Wrapped.
7. Begin a new chapter the following year.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript |
| Styling | Tailwind CSS |
| Build Tool | Vite |
| Backend | Node.js, Express |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Deployment | Render |
| Version Control | GitHub |

## Running Locally

Requires Node.js 22.18 or later.

```bash
git clone https://github.com/Rahishah01/becoming.git
cd becoming/becoming
npm ci --include=dev
npm run dev
```

Open http://localhost:3000.

The public demo can be explored without Firebase
configuration. To enable personal accounts and cloud
persistence, configure Firebase using the provided
`.env.example` and Firestore security rules.

## Privacy

Each authenticated user has a separate personal world.
Firebase Authentication and Firestore security rules
provide account-level access control.

Public demo photographs are illustrative inspiration,
not records of a user's actual achievements.

## Project Motivation

Originally inspired by the Create Your 2027 Vision Board
challenge, Becoming combines personal development,
product design, gamification, and web technology to make
goal-setting a continuous experience rather than a
one-time activity.

## Product Documentation

- [Product Requirements Document (PRD)](docs/Becoming_PRD.pdf)

## Developer

**Rahi Shah**

Computer Science | University of Illinois Chicago

---

*Your future isn't a checklist. It's a world to explore.*