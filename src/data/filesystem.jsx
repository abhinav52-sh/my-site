import React from 'react';

const ProjectLayout = ({ img, title, date, desc, stack, link }) => (
  <>
    <img src={img} className="hero-img" alt={title} />
    <div className="content-pad">
      <h2>{title}</h2>
      <p style={{ color: '#aaa', fontSize: '12px' }}>{date}</p>
      <p>{desc}</p>
      <p><strong>Stack:</strong></p>
      <ul>
        {stack.map((s, i) => <li key={i}>{s}</li>)}
      </ul>
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'inline-block',
            marginTop: '15px',
            padding: '8px 16px',
            background: 'var(--os-theme-accent, #3daee9)',
            color: '#fff',
            textDecoration: 'none',
            borderRadius: '6px',
            fontSize: '13px',
            fontWeight: 600
          }}
        >
          View Project
        </a>
      )}
    </div>
  </>
);

export const fileSystem = {
  about: {
    title: "User Profile",
    icon: "https://cdn-icons-png.flaticon.com/512/3135/3135715.png",
    width: 450,
    height: 600,
    type: "profile",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  contact: {
    title: "Contact Me",
    icon: "https://img.icons8.com/fluency/96/mail.png",
    width: 400,
    height: 500,
    type: "contact",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  skills: {
    title: "System Monitor",
    icon: "https://img.icons8.com/fluency/96/performance-macbook.png",
    width: 600,
    height: 450,
    type: "monitor",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  projects: {
    title: "File Manager",
    icon: "https://img.icons8.com/fluency/96/folder-invoices.png",
    width: 700,
    height: 450,
    type: "explorer",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  terminal: {
    title: "Terminal",
    icon: "https://img.icons8.com/fluency/96/console.png",
    width: 600,
    height: 350,
    type: "terminal",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  properties: {
    title: "Properties",
    icon: "https://cdn-icons-png.flaticon.com/512/3767/3767084.png",
    width: 350,
    height: 450,
    type: "properties",
    category: "system",
    desktop: false,
    startMenu: false,
    pinned: false
  },

  notepad: {
    title: "Notepad",
    icon: "https://img.icons8.com/fluency/96/notepad.png",
    width: 600,
    height: 450,
    type: "notepad",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  settings: {
    title: "Settings",
    icon: "https://img.icons8.com/fluency/96/settings.png",
    width: 700,
    height: 500,
    type: "settings",
    category: "system",
    desktop: true,
    startMenu: true,
    pinned: true
  },

  // --- Games ---
  game_snake: {
    title: "Snake",
    icon: "https://cdn-icons-png.flaticon.com/512/528/528076.png",
    width: 600,
    height: 500,
    type: "game_snake",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_2048: {
    title: "2048",
    icon: "https://cdn-icons-png.flaticon.com/512/3064/3064155.png",
    width: 500,
    height: 600,
    type: "game_2048",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_tictactoe: {
    title: "Tic Tac Toe",
    icon: "https://cdn-icons-png.flaticon.com/512/393/393060.png",
    width: 400,
    height: 500,
    type: "game_tictactoe",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_maze: {
    title: "Maze Runner",
    icon: "https://cdn-icons-png.flaticon.com/512/2541/2541991.png",
    width: 600,
    height: 500,
    type: "game_maze",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },
  game_tetris: {
    title: "Tetris",
    icon: "https://cdn-icons-png.flaticon.com/512/566/566312.png",
    width: 500,
    height: 650,
    type: "game_tetris",
    category: "games",
    desktop: false,
    startMenu: true,
    pinned: true
  },

  // --- Projects ---
  proj_helmet: {
    title: "Smart Helmet",
    icon: "https://cdn-icons-png.flaticon.com/512/1087/1087815.png",
    width: 450,
    height: 500,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: (
      <ProjectLayout
        img="https://images.unsplash.com/photo-1558346490-a72e53ae2d4f?q=80&w=1000&auto=format&fit=crop"
        title="Smart LoRaWAN Helmet"
        date="Aug 2024 - Sep 2024"
        desc="Built an IoT-based helmet to monitor biometrics and environmental hazards for coal mine workers."
        stack={["LoRaWAN communication", "Full-stack admin portal", "Arduino & Raspberry Pi"]}
        link="https://www.instructables.com/LoRaWAN-Based-Smart-Helmet-for-Coal-Mine-Workers/"
      />
    )
  },

  proj_apt: {
    title: "APT Detection Research",
    icon: "https://cdn-icons-png.flaticon.com/512/3067/3067451.png",
    width: 600,
    height: 600,
    category: "research", // Special category
    desktop: false,
    startMenu: true,
    pinned: true,
    content: (
      <ProjectLayout
        img="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=1000&auto=format&fit=crop"
        title="Unified APT Detection"
        date="In Progress (Honours Thesis)"
        desc="Developing a multi-branch Deep Learning framework to detect Advanced Persistent Threats (APTs) by fusing heterogenous data. Implementing Federated Learning with Flower framework."
        stack={["Federated Learning", "Python & TensorFlow", "Cybersecurity", "Deep Learning"]}
      />
    )
  },

  proj_capstone: {
    title: "DiscountMate",
    icon: "https://cdn-icons-png.flaticon.com/512/1087/1087815.png",
    width: 450,
    height: 500,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: (
      <ProjectLayout
        img="https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=1000&auto=format&fit=crop"
        title="Web Dev Team Lead"
        date="Capstone Project"
        desc="Led a 5-member development team delivering key frontend features."
        stack={["Delivered product dashboard", "Improved efficiency by 25%", "Mentored 3 junior devs"]}
      />
    )
  },
  proj_robot: {
    title: "Patrolling Robot",
    icon: "https://cdn-icons-png.flaticon.com/512/1087/1087815.png",
    width: 450,
    height: 500,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: (
      <ProjectLayout
        img="https://images.unsplash.com/photo-1485827404703-89b55fcc595e?q=80&w=1000&auto=format&fit=crop"
        title="Autonomous Robot"
        date="May 2023 - Jun 2023"
        desc="Designed for sensitive areas with automatic path following."
        stack={["Land mine detection", "Live video feed", "C++ Embedded"]}
      />
    )
  },
  proj_dev: {
    title: "DevDeakin",
    icon: "https://cdn-icons-png.flaticon.com/512/1087/1087815.png",
    width: 450,
    height: 500,
    category: "projects",
    desktop: false,
    startMenu: true,
    pinned: false,
    content: (
      <ProjectLayout
        img="https://images.unsplash.com/photo-1498050108023-c5249f4df085?q=80&w=1000&auto=format&fit=crop"
        title="University Platform"
        date="Web Application"
        desc="Full-stack website for university news and authorization."
        stack={["ReactJS Frontend", "Firebase Backend", "Stripe Integration"]}
      />
    )
  }
};