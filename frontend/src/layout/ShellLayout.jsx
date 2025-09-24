import { Outlet } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';

export default function ShellLayout() {
  return (
    <>
      <Header />
      <main className="container">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
