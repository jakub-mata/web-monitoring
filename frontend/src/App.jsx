import './App.css';
import { Routes, Route } from 'react-router-dom';
import ShellLayout from './layout/ShellLayout';
import LandingPage from './LandingPage';
import Projects from './Projects/Projects';
import ProjectCreateForm from './Projects/ProjectCreateForm';
import ProjectUpdate from './Projects/ProjectUpdate';
//import Monitors from './Monitors';
import ProjectDetail from './Projects/ProjectsDetail';
import MonitorDetail from './Monitors/MonitorDetail';

export default function App() {
  return (
    <Routes>
      <Route element={<ShellLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/new" element={<ProjectCreateForm />}></Route>
        <Route path="projects/:id" element={<ProjectDetail />}></Route>
        <Route path="projects/:id/update" element={<ProjectUpdate />}></Route>
        <Route path="/projects/:pid/monitors/:mid" element={<MonitorDetail />} />
      </Route>
    </Routes>
  );
}
