import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createProject } from '../api/projects';

/**
 * ProjectCreateForm
 * -----------------
 * Simple controlled form for creating a new Project.
 * - Uses local component state for all inputs.
 * - On submit, parses comma-separated tags, calls the API, and redirects to /projects.
 * - Shows a loading state (disables the submit button) and basic error feedback.
 */
export default function ProjectCreateForm() {
  // React Router navigation helper to redirect after successful creation.
  const nav = useNavigate();

  // Controlled inputs: label (required), description (optional), raw tags string.
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');

  // UX flags: loading (submitting in progress) and a simple error message string.
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  /**
   * Handle form submission:
   * - Prevents default browser submit behavior.
   * - Resets error, sets loading state.
   * - Splits `tagsInput` by comma into a clean string[] (trimmed, no empties).
   * - Calls `createProject` API with minimal payload.
   * - On success, navigates back to the projects list.
   * - On failure, surfaces a human-readable error (fallback to raw message).
   * - Always clears loading flag in `finally`.
   */
  const onSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      // Convert "tag1, tag2, ..." into ["tag1", "tag2"]
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      // NOTE: `userId: "1"` is hardcoded here; replace with the real user id/auth context in production.
      await createProject({
        userId: '1',
        label,
        description,
        tags,
      });

      // Redirect to the projects listing after successful creation.
      nav('/projects');
    } catch (e) {
      // Display a basic error message. You could map known API errors to friendlier copy here.
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="form-center container">
      {/* The form is controlled: inputs mirror component state and vice-versa */}
      <form onSubmit={onSubmit} className="card form-card">
        <h2>New Project</h2>

        {/* Label (required) */}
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

        {/* Description (optional, multiline) */}
        <label style={{ marginTop: 12 }}>
          Description
          <textarea
            className="input descriptionTextArea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Production monitoring..."
            rows={3}
          />
        </label>

        {/* Tags as a comma-separated list; parsed on submit */}
        <label style={{ marginTop: 12 }}>
          Tags (separate with commas)
          <input
            className="input"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="prod, web"
          />
        </label>

        {/* Error feedback (simple inline text). Consider ARIA live region for better accessibility. */}
        {err && (
          <p className="muted" style={{ color: '#fda4af' }}>
            {err}
          </p>
        )}

        {/* Submit row: button reflects loading state and is disabled while submitting */}
        <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" disabled={loading}>
            {loading ? 'Saving...' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
