import { Link } from 'react-router-dom';

export default function LandingPage() {
  const repoUrl =
    import.meta.env.VITE_REPO_URL || 'https://gitlab.mff.cuni.cz/teaching/nswi153/2024-25/team-011';

  return (
    <div className="landing">
      {/* HERO */}
      <section className="hero">
        <div className="container hero-inner">
          <h1>Monitorini — simple service monitoring</h1>
          <p className="lead">
            The goal of this project is to build a service similar to UptimeRobot: a user creates{' '}
            <strong>projects</strong>, adds <strong>monitors</strong>
            (Ping or Website) to them, and the app periodically checks availability. Results are
            shown in dashboards (list, calendar, chart) with <em>live</em> refresh.
          </p>

          <div className="cta-row">
            <Link to="/projects" className="btn btn-primary">
              Go to Projects
            </Link>
            <a href={repoUrl} className="btn btn-ghost" target="_blank" rel="noreferrer">
              Source Code (Repo)
            </a>
          </div>

          {/* badge preview (up/down) */}
          <div className="badge-examples" aria-label="Badge examples">
            <svg viewBox="0 0 160 20" width="160" height="20" role="img" aria-label="status up">
              <title>status: up</title>
              <rect width="70" height="20" fill="#2f3a59" />
              <rect x="70" width="90" height="20" fill="#2ea043" />
              <text x="35" y="14" textAnchor="middle" fontSize="11" fill="#fff">
                status
              </text>
              <text x="115" y="14" textAnchor="middle" fontSize="11" fill="#fff">
                up
              </text>
            </svg>
            <svg viewBox="0 0 160 20" width="160" height="20" role="img" aria-label="status down">
              <title>status: down</title>
              <rect width="70" height="20" fill="#2f3a59" />
              <rect x="70" width="90" height="20" fill="#d73a49" />
              <text x="35" y="14" textAnchor="middle" fontSize="11" fill="#fff">
                status
              </text>
              <text x="115" y="14" textAnchor="middle" fontSize="11" fill="#fff">
                down
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* brief features */}
      <section className="features container">
        <div className="feature">
          <h3>Projects & Tags</h3>
          <p>Create/delete projects, filter by label and tags, sort results.</p>
        </div>
        <div className="feature">
          <h3>Monitors</h3>
          <p>Ping (host + port) and Website (URL, status code check, keyword checks).</p>
        </div>
        <div className="feature">
          <h3>Live history</h3>
          <p>Live updates ≤ 5 s without reload; list, calendar, and response-time chart.</p>
        </div>
      </section>

      {/* About the project + repo link */}
      <section className="howto">
        <div className="container">
          <h2>About the Project</h2>
          <p>
            This application monitors service availability and measures response time. The aim is to
            provide a quick overview of service health and a shareable status via an{' '}
            <strong>HTTP badge</strong> (up/down).
          </p>
          <p>
            Repository with the source code:{' '}
            <a href={repoUrl} target="_blank" rel="noreferrer">
              {repoUrl}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
