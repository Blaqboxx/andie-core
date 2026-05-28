export default function LeftNav({ sections, activeSection, onSelectSection }) {
  return (
    <aside className="left-nav">
      {(sections || []).map((section) => {
        const isActive = activeSection === section;
        return (
          <button
            key={section}
            className={`left-nav-item ${isActive ? 'left-nav-item-active' : ''}`}
            onClick={() => onSelectSection(section)}
          >
            {section}
          </button>
        );
      })}
    </aside>
  );
}
