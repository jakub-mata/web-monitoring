import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getProject, updateProject } from '../api/projects';

export default function ProjectUpdate() {
  const { id } = useParams();
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const p = await getProject(id);
        setLabel(p.label || '');
        setDescription(p.description || '');
        setTagsInput(Array.isArray(p.tags) ? p.tags.join(', ') : '');
      } catch (e) {
        setErr(e.message || 'Nepodarilo sa načítať projekt.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setSaving(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await updateProject(id, { label, description, tags });
      nav('/projects');
    } catch (e) {
      setErr(e.message || 'Uloženie zlyhalo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <section className="container">
        <p className="muted">Načítavam…</p>
      </section>
    );
  if (err)
    return (
      <section className="container">
        <p className="muted" style={{ color: '#fda4af' }}>
          {err}
        </p>
        <Link to="/projects" className="btn">
          ← Späť
        </Link>
      </section>
    );

  return (
    <section className="container">
      <div className="projects-header">
        <h1>Upraviť projekt</h1>
        <Link to="/projects" className="btn">
          ← Späť na projekty
        </Link>
      </div>

      <div className="form-center">
        <form onSubmit={onSubmit} className="card form-card">
          <label>
            Label
            <input
              className="input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
              placeholder="E-shop"
            />
          </label>

          <label style={{ marginTop: 12 }}>
            Popis
            <textarea
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Monitoring produkcie…"
              rows={3}
            />
          </label>

          <label style={{ marginTop: 12 }}>
            Tagy (oddeľ čiarkou)
            <input
              className="input"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="prod, web"
            />
          </label>

          <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? 'Ukladám…' : 'Uložiť zmeny'}
            </button>
            <Link to="/projects" className="btn">
              Zrušiť
            </Link>
          </div>
        </form>
      </div>
    </section>
  );
}
