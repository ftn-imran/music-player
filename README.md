# 🎧 SonicWave - Music Player

SonicWave is a full-stack **MERN + Redis** music streaming platform featuring a responsive User Client, a role-protected Admin Panel, and a RESTful Backend API. Stream tracks smoothly with HTTP Byte-Range seeking, organize playlists, track listening history, and manage your catalog from one unified workspace.

---

## 📌 Features

- 🔐 **Secure Auth:** 6-digit email OTP verification for signup & password reset with JWT rotation
- 🎶 **Audio Streaming & Seek Controls:** Smooth HTTP Byte-Range streaming (`206 Partial Content`), drag/touch seek bar, and keyboard shortcuts
- 🔀 **Queue & Shuffle:** Dynamic playback queue, shuffle mode, repeat controls, and full-screen player
- 💜 **Playlists & Liked Songs:** Create/edit public or private playlists and save favorite tracks
- 🕒 **Play History:** Track listening activity with timestamps and one-click removal/clear options
- 🔍 **Search & Genre Filtering:** Live debounced track search, trending tracks, albums, artists, and genre browsing
- 🛠️ **Admin Dashboard & Uploads:** Analytics charts, track/album/artist/user management, and safe artist deletion guards
- 🖼️ **Image Cropping (1:1):** Built-in square cropper with client compression (`≤ 2 MB` post-crop) for covers & avatars
- ⚡ **Redis Caching:** Fast cached responses with automatic MongoDB fallback
- 📱 **PWA Support:** Installable web app experience with offline navigation fallback
- 📐 **Fully Responsive UI:** Smooth layout across mobile, tablet, and desktop screens
- 🎨 **Clean Modern Design:** Custom dark sonic palette with accessible modals and loading skeletons

---

## 🛠️ Tech Stack

### Client (Frontend)
- React
- Vite
- React Router
- Tailwind CSS
- Axios
- Lucide React

### Admin Panel
- React
- Vite
- React Router
- Tailwind CSS
- Recharts
- Axios
- Lucide React

### Backend
- Node.js
- Express
- MongoDB & Mongoose
- Redis
- JWT (`jsonwebtoken`) & `bcryptjs`
- Multer
- Nodemailer
- Helmet & CORS
- Express Rate Limit
- Cookie Parser, Morgan & Dotenv

---

## 📂 Project Structure

```text
music-player/
├── backend/
│   ├── server.js
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── config/
│       ├── controllers/
│       ├── middlewares/
│       ├── models/
│       ├── routes/
│       └── utils/
├── client/
│   ├── public/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── pages/
│       ├── services/
│       └── utils/
├── admin/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── pages/
│       └── services/
└── README.md
```

---

## 🚀 Getting Started

1️⃣ **Clone the Repository**
```bash
git clone https://github.com/ftn-imran/music-player.git
```

2️⃣ **Navigate to the Project**
```bash
cd music-player
```

3️⃣ **Install Dependencies**
```bash
# Backend
cd backend && npm install

# Client
cd ../client && npm install

# Admin Panel
cd ../admin && npm install
```

4️⃣ **Setup Environment Variables**

Copy each `.env.example` template to `.env` in `backend/`, `client/`, and `admin/`, then fill in your local MongoDB, Redis (optional), SMTP credentials, and two distinct 32+ character random JWT secrets generated locally (for example with `openssl rand -hex 32`):
```bash
cp backend/.env.example backend/.env
cp client/.env.example client/.env
cp admin/.env.example admin/.env
```

---

## ▶️ Run the Application

Run each app in a separate terminal from the project root (`music-player/`):

**Start Backend (`http://localhost:5000`):**
```bash
cd backend
npm run dev
```

**Start Client (`http://localhost:5173`):**
```bash
cd client
npm run dev
```

**Start Admin (`http://localhost:5174`):**
```bash
cd admin
npm run dev
```

> For production builds, run `npm run build` inside `client/` and `admin/`, and `npm start` inside `backend/`.

---

## 🎵 Music Player Modules

### 🎧 Player & Streaming
- Byte-range audio streaming
- Smooth drag/touch seek
- Queue & shuffle mode
- Keyboard playback shortcuts

### 📚 Library & Playlists
- Custom playlist CRUD
- Public/private playlist toggle
- Liked songs collection
- Listening history tracker

### 🛠️ Admin Panel
- Role-protected studio dashboard
- Song, album & artist CRUD
- Audio preview & 1:1 cropper
- Linked-artist delete guard

### 🔐 Authentication & Security
- Email OTP verification
- Role-based access control
- Isolated client/admin sessions
- Endpoint rate limiting
- Magic-byte upload validation

---

## 🌱 Future Improvements

- 📝 Time-synced `.lrc` lyrics viewer
- 🌐 OAuth social login (Google / GitHub)
- 📥 Offline audio track downloads
- 🤝 Collaborative shared playlists
- 🧪 Automated integration & UI test suite

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create a new feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to your branch (`git push origin feature/your-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License**.

---

## 👨‍💻 Author

**Imran Ali**
💻 MERN Stack Developer
GitHub: https://github.com/ftn-imran

---

## ⭐ Support

If you like this project or found it helpful, consider giving the repository a ⭐ on GitHub!
