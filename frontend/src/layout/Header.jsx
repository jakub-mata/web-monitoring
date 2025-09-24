import { Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  // close the menu after navigation (route change)
  useEffect(() => setOpen(false), [location.pathname]);

  // add "elevation" (scrolled style) when the page is scrolled
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`hdr ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container hdr__inner">
        {/* Brand */}
        <Link to="/" className="hdr__brand" aria-label="Monitorini — home">
          <span className="hdr__logo" aria-hidden />
          <span className="hdr__brand-text">
            Monitor<span className="hdr__accent">ini</span>
          </span>
        </Link>

        {/* Burger */}
        <button
          className={`hdr__burger ${open ? 'is-open' : ''}`}
          aria-label="Toggle navigation"
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>

        {/* Nav */}
        <nav
          id="primary-nav"
          className={`nav ${open ? 'is-open' : ''}`}
          aria-label="Primary navigation"
        >
          <NavLink
            to="/"
            end
            className={({ isActive }) => 'nav__link' + (isActive ? ' is-active' : '')}
          >
            Home
          </NavLink>

          <NavLink
            to="/projects"
            className={({ isActive }) => 'nav__link' + (isActive ? ' is-active' : '')}
          >
            Projects
          </NavLink>

          <a
            className="nav__cta"
            href="https://gitlab.mff.cuni.cz/teaching/nswi153/2024-25/team-011"
            target="_blank"
            rel="noreferrer"
          >
            Repository
          </a>
        </nav>
      </div>
    </header>
  );
}
