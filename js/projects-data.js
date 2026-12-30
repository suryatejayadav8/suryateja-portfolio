/**
 * Verified project catalog & skills derived directly from inspecting
 * public repositories under https://github.com/suryatejayadav8.
 * Live GitHub metadata (stars, forks, language, updated_at) is merged
 * at runtime via the GitHub REST API without any secret tokens.
 */

window.PORTFOLIO_DATA = {
  githubUsername: "suryatejayadav8",
  projects: [
    {
      repoName: "springboot-devops-cicd-automation",
      title: "Student Management System – DevOps CI/CD Automation",
      category: "DevOps & CI/CD",
      categories: ["DevOps & CI/CD", "Full Stack", "Java", "Database"],
      status: "Complete Project",
      thumbnail: "assets/thumbs/student-management-preview.svg",
      thumbnailAlt: "Student Management System dashboard preview showing student academic records, course enrollment, attendance tracking, and Spring Boot DevOps CI/CD status",
      shortDescription:
        "Developed a Student Management System using Java and Spring Boot and implemented an end-to-end DevOps CI/CD pipeline using Jenkins, Docker, SonarQube, Prometheus, and Grafana.",
      architectureNote:
        "Layered Java 21 Spring Boot REST API backed by MySQL 8.4, modern React + Vite dashboard deployed on Vercel, automated 8-stage Jenkins CI/CD pipeline with SonarQube Quality Gate, and Prometheus + Grafana observability.",
      technologies: [
        "Java",
        "Spring Boot",
        "MySQL",
        "Jenkins",
        "Docker",
        "SonarQube",
        "Prometheus",
        "Grafana",
        "Git",
        "GitHub"
      ],
      features: [
        "Full Student CRUD REST API with validation, duplicate email protection, and MySQL 8.4 persistence",
        "8-stage Jenkins CI/CD pipeline with JUnit 5 tests, SonarQube Quality Gate, and Docker builds",
        "Live DevOps dashboard integrating Spring Boot Actuator, Jenkins, SonarQube, Prometheus, and Grafana"
      ],
      githubUrl: "https://github.com/suryatejayadav8/springboot-devops-cicd-automation",
      liveUrl: "https://student-management-system-nine-lac.vercel.app",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-12-22T18:35:00Z"
      }
    },
    {
      repoName: "HCL-Employee-Management-System",
      title: "PeopleDesk — Employee Management System",
      category: "Full Stack",
      categories: ["Full Stack", "Java", "DevOps & CI/CD", "Database"],
      status: "Complete Project",
      thumbnail: "assets/thumbs/employee-management-preview.png",
      thumbnailAlt: "PeopleDesk Employee Management System live admin dashboard showing employee KPIs, hiring chart, and employee records table",
      shortDescription:
        "Full-stack Employee Management System built with a Spring Boot 3.4.5 REST API, MySQL persistence, and a responsive HTML/CSS/JavaScript admin dashboard with CI/CD pipeline support.",
      architectureNote:
        "Layered Spring Boot backend (Controller, Service, Repository, DTO validation, GlobalExceptionHandler) paired with a static Fetch API frontend, MySQL schema, Jenkinsfile, Dockerfile, and Render/Vercel configs.",
      technologies: [
        "Java 17",
        "Spring Boot 3.4.5",
        "Spring Data JPA",
        "Hibernate",
        "MySQL",
        "JavaScript",
        "HTML5 & CSS3",
        "Docker",
        "Jenkins",
        "SonarQube"
      ],
      features: [
        "Full employee CRUD operations with search by name or email and duplicate email protection",
        "Dashboard analytics for total, active, inactive, and department counts with CSV export/import",
        "Centralized REST exception handling, Bean Validation, CORS config, and Jenkins + Docker pipeline"
      ],
      githubUrl: "https://github.com/suryatejayadav8/HCL-Employee-Management-System",
      liveUrl: "",
      fallbackMeta: {
        language: "JavaScript",
        stars: 0,
        forks: 0,
        updatedAt: "2026-12-16T21:41:06Z"
      }
    },
    {
      repoName: "Mental-Math-Game-",
      title: "Mental Math Game (Web, API & Desktop)",
      category: "Full Stack",
      categories: ["Full Stack", "Java", "Database"],
      status: "Complete Project",
      thumbnail: "assets/thumbs/mental-math.svg",
      thumbnailAlt: "Mental Math Game React and Spring Boot application preview",
      shortDescription:
        "Multi-interface timed arithmetic challenge game featuring a React 18 + Vite web app deployed on Vercel, a Spring Boot 3.4 REST API, a Java Swing desktop GUI, and MySQL score tracking.",
      architectureNote:
        "Shared Java 17 domain & question-generation core consumed by both Spring Boot REST controllers (/api/auth, /api/game, /api/leaderboard) and a dark-navy Java Swing desktop application with JDBC persistence.",
      technologies: [
        "Java 17",
        "Spring Boot 3.4",
        "React 18",
        "Vite",
        "React Router",
        "Java Swing",
        "JDBC",
        "MySQL",
        "JUnit",
        "Vercel"
      ],
      features: [
        "Timed 10-question rounds across Easy, Medium, and Hard difficulty tiers with speed-bonus scoring",
        "Player authentication, global Top 10 leaderboard, score history, and accuracy breakdown",
        "Preserved Java Swing desktop GUI, console CLI mode, and JUnit + JDBC test suite"
      ],
      githubUrl: "https://github.com/suryatejayadav8/Mental-Math-Game-",
      liveUrl: "https://mental-math-game-psi.vercel.app",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-11-23T13:00:26Z"
      }
    },
    {
      repoName: "online-shopping-management-system",
      title: "ELECTROHUB – Full-Stack Electronics E-Commerce Application",
      category: "Full Stack",
      categories: ["Full Stack", "Java", "Frontend", "Database", "DevOps & CI/CD"],
      status: "Complete Project",
      thumbnail: "assets/thumbs/electrohub/products_catalog.png",
      thumbnailAlt: "ELECTROHUB electronics e-commerce storefront featuring navigation bar, search bar, shopping cart icon, category filters, and product cards with pricing",
      detailsUrl: "projects/electrohub.html",
      shortDescription:
        "Full-stack electronics e-commerce application built with React.js, TypeScript, Spring Boot, Spring Security, MySQL, and Maven. Includes secure authentication, role-based authorization, email OTP verification, product management, search, shopping cart, wishlist, checkout, and order processing. Uses Docker, Docker Compose, Jenkins, and SonarQube for containerization and CI/CD workflows, with AWS cloud deployment work.",
      architectureNote:
        "React 18 + TypeScript + Vite SPA hosted behind Nginx reverse proxy (/api -> backend) to a Spring Boot 3.4.5 REST API (Java 21, Spring Security, Spring Data JPA, Flyway) backed by MySQL 8.4 (shopping_db), containerized with Docker & Docker Compose and automated via Jenkins CI/CD and SonarQube.",
      technologies: [
        "Java",
        "Spring Boot",
        "Spring Security",
        "Spring Data JPA",
        "MySQL 8.4",
        "React.js",
        "TypeScript",
        "Vite",
        "Tailwind CSS",
        "Nginx",
        "Docker",
        "Docker Compose",
        "Jenkins",
        "SonarQube",
        "Maven",
        "AWS",
        "Git",
        "GitHub"
      ],
      features: [
        "Passwordless Email OTP login/registration via Gmail SMTP, electronics browsing, search & filtering",
        "Product details, wishlist management, MySQL-persisted cart, Cash on Delivery (COD) checkout & admin dashboard",
        "Containerized 3-tier Docker Compose stack with Nginx reverse proxy, 11-stage Jenkins CI/CD & SonarQube quality gate"
      ],
      githubUrl: "https://github.com/suryatejayadav8/online-shopping-management-system",
      liveUrl: "",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-12-26T19:46:48Z"
      }
    },
    {
      repoName: "devops-cicd-project",
      title: "Spring Boot DevOps CI/CD Pipeline",
      category: "DevOps & CI/CD",
      categories: ["DevOps & CI/CD", "Java"],
      status: "Complete Project",
      thumbnail: "Newportfoilo/devops4.png.jpg",
      thumbnailAlt: "DevOps CI/CD pipeline illustration for Spring Boot, Jenkins, Docker, and Kubernetes",
      shortDescription:
        "Containerized Spring Boot microservice with a Jenkins declarative pipeline, Dockerfile, and Kubernetes Deployment & Service manifests featuring readiness probes.",
      architectureNote:
        "Exposes / and /health REST endpoints packaged via Maven into an Eclipse Temurin 17 JRE container image and configured for 3-replica Kubernetes deployment.",
      technologies: [
        "Java 17",
        "Spring Boot",
        "Maven",
        "Jenkins",
        "Docker",
        "Kubernetes",
        "GitHub"
      ],
      features: [
        "Declarative Jenkinsfile automating repository checkout, Maven build, and JUnit test stages",
        "Containerized runtime using Eclipse Temurin 17 JRE Dockerfile exposing port 8080",
        "Kubernetes Deployment (3 replicas + /health readiness probe) and Service YAML manifests"
      ],
      githubUrl: "https://github.com/suryatejayadav8/devops-cicd-project",
      liveUrl: "",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-09-06T11:37:02Z"
      }
    },
    {
      repoName: "RoadSense-Mobile-Django-",
      title: "RoadSense Mobile — Road Surface Analyzer",
      category: "Python",
      categories: ["Python", "Web Development", "Database"],
      status: "Working Prototype",
      thumbnail: "assets/thumbs/roadsense.svg",
      thumbnailAlt: "RoadSense Mobile Django and OpenCV road image analysis preview",
      shortDescription:
        "Django web application that lets authenticated users upload road surface images and detect conditions such as smooth roads, cracks, uneven surfaces, or potential potholes using OpenCV.",
      architectureNote:
        "Django MVT app with custom user registration/login (hashed passwords), SQLite persistence, Base64 image preview, and OpenCV Canny edge, contour, and contrast heuristics.",
      technologies: [
        "Python",
        "Django",
        "OpenCV",
        "NumPy",
        "SQLite",
        "HTML5",
        "CSS3"
      ],
      features: [
        "User registration, hashed password authentication, and session-protected analysis dashboard",
        "Image validation (MIME & 5 MB size check) with direct in-memory Base64 preview",
        "OpenCV Canny edge, morphological closing, and contour-area analysis with confidence score"
      ],
      githubUrl: "https://github.com/suryatejayadav8/RoadSense-Mobile-Django-",
      liveUrl: "",
      fallbackMeta: {
        language: "HTML",
        stars: 0,
        forks: 0,
        updatedAt: "2026-09-26T18:37:57Z"
      }
    },
    {
      repoName: "Authentication-Web-Application",
      title: "Spring MVC 6 Employee CRUD Web App",
      category: "Java",
      categories: ["Java", "Database", "Web Development"],
      status: "Complete Project",
      thumbnail: "assets/thumbs/spring-mvc.svg",
      thumbnailAlt: "Spring MVC 6 and MySQL JSP employee management application preview",
      shortDescription:
        "Java EE / Jakarta EE web application built inside the repository with Spring MVC 6, Spring JDBC, JSP/JSTL views, and MySQL for managing employee records on Apache Tomcat 10.1.",
      architectureNote:
        "Java-configured Spring MVC (WebAppInitializer, WebConfig, DataSourceConfig) using JdbcTemplate + RowMapper and WAR packaging for Jakarta Servlet 6.0 / Tomcat 10.1.",
      technologies: [
        "Java 17",
        "Spring MVC 6",
        "Spring JDBC",
        "Jakarta JSP & JSTL",
        "MySQL",
        "Maven",
        "Apache Tomcat 10.1"
      ],
      features: [
        "List, view, create, edit, and delete employee records mapped via Spring JdbcTemplate & RowMapper",
        "Annotation-based Java configuration without XML boilerplate and custom error view handling",
        "Includes SQL setup schema (schema.sql) and responsive server-rendered JSP views"
      ],
      githubUrl: "https://github.com/suryatejayadav8/Authentication-Web-Application",
      liveUrl: "",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-07-03T13:42:35Z"
      }
    },
    {
      repoName: "Python-Project",
      title: "Python Automation, API & Flask Suite",
      category: "Python",
      categories: ["Python", "Web Development"],
      status: "Practice Collection",
      thumbnail: "assets/thumbs/python-suite.svg",
      thumbnailAlt: "Python multi-task project suite preview",
      shortDescription:
        "Four-part Python project collection covering OS file organization, live CoinGecko API price fetching, Pandas CSV student data analysis, and a Flask web form application.",
      architectureNote:
        "Organized into four standalone task modules: FileOrganizerProject (os/shutil), WeatherApiProject (CoinGecko REST via requests), DataAnalysisProject (Pandas), and FlaskProject.",
      technologies: [
        "Python",
        "Flask",
        "Pandas",
        "Requests",
        "HTML5",
        "REST APIs"
      ],
      features: [
        "Task 1: Automated directory sorter grouping Images, Documents, Audio, Videos, and Python files",
        "Task 2 & 3: Live CoinGecko crypto price CLI via requests and Pandas CSV marks statistics",
        "Task 4: Flask web app handling GET/POST student marks submission with Jinja templates"
      ],
      githubUrl: "https://github.com/suryatejayadav8/Python-Project",
      liveUrl: "",
      fallbackMeta: {
        language: "Python",
        stars: 0,
        forks: 0,
        updatedAt: "2026-08-24T03:29:26Z"
      }
    },
    {
      repoName: "java-cicd-project",
      title: "Java Maven & JUnit 5 CI Foundation",
      category: "DevOps & CI/CD",
      categories: ["DevOps & CI/CD", "Java"],
      status: "Practice Project",
      thumbnail: "Newportfoilo/devops2.png.png",
      thumbnailAlt: "Java Maven and JUnit 5 CI/CD practice project preview",
      shortDescription:
        "Foundational Java 17 Maven project built to practice automated compilation, dependency management, and JUnit 5 unit testing for Jenkins and GitHub CI workflows.",
      architectureNote:
        "Standard Maven layout (src/main/java and src/test/java) with JUnit 5 assertions verifying core static utility logic.",
      technologies: ["Java 17", "Apache Maven", "JUnit 5", "Git", "GitHub"],
      features: [
        "Clean Maven pom.xml build lifecycle configuration (mvn clean install / mvn test)",
        "JUnit 5 unit test suite validating Java business methods",
        "Structured as a lightweight CI pipeline verification target"
      ],
      githubUrl: "https://github.com/suryatejayadav8/java-cicd-project",
      liveUrl: "",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-06-26T10:30:32Z"
      }
    },
    {
      repoName: "JSP-Login-Project",
      title: "JSP Login & Registration Prototype",
      category: "Java",
      categories: ["Java", "Web Development"],
      status: "Practice Prototype",
      thumbnail: "assets/thumbs/jsp-login.svg",
      thumbnailAlt: "JSP Login and Registration glassmorphism UI preview",
      shortDescription:
        "Beginner Java web application using JSP pages, CSS3 glassmorphism styling, and Apache Tomcat to implement a multi-page login and welcome flow.",
      architectureNote:
        "Eclipse Dynamic Web / Maven-style src/main/webapp structure containing JSP login form (a.jsp), credential check handler (b.jsp), and welcome/registration view (c.jsp).",
      technologies: ["Java", "JSP", "HTML5", "CSS3", "Apache Tomcat"],
      features: [
        "Glassmorphic animated login interface built with pure CSS3 and JSP",
        "Server-side JSP request parameter handling and redirect flow",
        "Configured with web.xml deployment descriptor for Apache Tomcat"
      ],
      githubUrl: "https://github.com/suryatejayadav8/JSP-Login-Project",
      liveUrl: "",
      fallbackMeta: {
        language: "Java",
        stars: 0,
        forks: 0,
        updatedAt: "2026-06-23T13:32:33Z"
      }
    }
  ],

  skills: [
    {
      group: "Programming Languages",
      icon: "fa-solid fa-code",
      items: [
        { name: "Java 21", iconClass: "devicon-java-plain colored" },
        { name: "TypeScript", iconClass: "devicon-typescript-plain colored" },
        { name: "Python", iconClass: "devicon-python-plain colored" },
        { name: "JavaScript", iconClass: "devicon-javascript-plain colored" },
        { name: "SQL", iconClass: "fa-solid fa-database" },
        { name: "HTML5", iconClass: "devicon-html5-plain colored" },
        { name: "CSS3", iconClass: "devicon-css3-plain colored" }
      ]
    },
    {
      group: "Frontend",
      icon: "fa-solid fa-layer-group",
      items: [
        { name: "React 18", iconClass: "devicon-react-original colored" },
        { name: "Vite", iconClass: "devicon-vitejs-plain colored" },
        { name: "React Router", iconClass: "devicon-reactrouter-plain colored" },
        { name: "Tailwind CSS", iconClass: "devicon-tailwindcss-original colored" },
        { name: "JSP & JSTL", iconClass: "fa-solid fa-file-code" },
        { name: "Java Swing", iconClass: "fa-solid fa-desktop" },
        { name: "Chart.js", iconClass: "fa-solid fa-chart-column" }
      ]
    },
    {
      group: "Backend & Frameworks",
      icon: "fa-solid fa-server",
      items: [
        { name: "Spring Boot 3", iconClass: "devicon-spring-original colored" },
        { name: "Spring Security", iconClass: "fa-solid fa-shield-halved" },
        { name: "Spring MVC 6", iconClass: "devicon-spring-original colored" },
        { name: "Spring Data JPA", iconClass: "fa-solid fa-cubes" },
        { name: "Hibernate & JDBC", iconClass: "devicon-hibernate-plain colored" },
        { name: "Django", iconClass: "devicon-django-plain" },
        { name: "Flask", iconClass: "devicon-flask-original" },
        { name: "REST APIs", iconClass: "fa-solid fa-plug" }
      ]
    },
    {
      group: "Databases",
      icon: "fa-solid fa-database",
      items: [
        { name: "MySQL", iconClass: "devicon-mysql-original colored" },
        { name: "SQLite", iconClass: "devicon-sqlite-plain colored" }
      ]
    },
    {
      group: "DevOps, Cloud & Tools",
      icon: "fa-solid fa-gears",
      items: [
        { name: "Jenkins", iconClass: "devicon-jenkins-line colored" },
        { name: "Docker", iconClass: "devicon-docker-plain colored" },
        { name: "Nginx", iconClass: "devicon-nginx-original colored" },
        { name: "Kubernetes", iconClass: "devicon-kubernetes-plain colored" },
        { name: "Maven", iconClass: "devicon-maven-plain colored" },
        { name: "Git", iconClass: "devicon-git-plain colored" },
        { name: "GitHub", iconClass: "devicon-github-original" },
        { name: "Linux", iconClass: "devicon-linux-plain" },
        { name: "AWS (EC2, S3, IAM)", iconClass: "devicon-amazonwebservices-plain-wordmark colored" },
        { name: "SonarQube", iconClass: "devicon-sonarqube-original colored" },
        { name: "JUnit 5", iconClass: "devicon-junit-plain colored" },
        { name: "Vitest", iconClass: "fa-solid fa-vial-circle-check" },
        { name: "OpenCV & Pandas", iconClass: "devicon-opencv-plain colored" },
        { name: "Vercel & Render", iconClass: "devicon-vercel-original" }
      ]
    }
  ]
};
