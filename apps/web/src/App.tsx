const pillars = [
  ["Skills intelligence", "A structured foundation for competencies, proficiency and evidence."],
  ["Fair assessment", "Transparent review workflows with accountable human validation."],
  ["Workforce growth", "Make capability gaps visible and connect them to development plans."]
];

export default function App() {
  return (
    <main className="shell">
      <nav><span className="mark">S</span><strong>SkillMatrix</strong><span className="nav-note">WORKFORCE INTELLIGENCE</span></nav>
      <section className="hero">
        <p className="eyebrow">PEOPLE · CAPABILITY · GROWTH</p>
        <h1>Understand the skills<br /><em>your workforce needs.</em></h1>
        <p className="intro">A clear, evidence-led view of workforce capability — built to help teams develop talent, plan with confidence and make better-informed decisions.</p>
        <span className="status">Platform foundation · Milestone 1</span>
      </section>
      <section className="pillars">{pillars.map(([title, body]) => <article key={title}><div className="dot" /><h2>{title}</h2><p>{body}</p></article>)}</section>
      <footer>SkillMatrix <span>Transparent insights. Human decisions.</span></footer>
    </main>
  );
}
