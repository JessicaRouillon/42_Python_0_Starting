function App() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Matcha home">
          Matcha
        </a>
        <nav aria-label="Primary navigation">
          <a href="/login">Sign in</a>
          <a className="button button-primary" href="/register">
            Create account
          </a>
        </nav>
      </header>

      <main className="site-main">
        <section className="welcome-panel" aria-labelledby="welcome-title">
          <p className="eyebrow">A more intentional way to meet</p>
          <h1 id="welcome-title">Find a connection that feels like you.</h1>
          <p className="intro">
            Complete your profile, discover compatible people nearby, and start
            conversations when the interest is mutual.
          </p>
          <a className="button button-primary" href="/register">
            Get started
          </a>
        </section>
      </main>

      <footer className="site-footer">
        <span>Matcha</span>
        <span>Built for meaningful connections.</span>
      </footer>
    </div>
  );
}

export default App;
