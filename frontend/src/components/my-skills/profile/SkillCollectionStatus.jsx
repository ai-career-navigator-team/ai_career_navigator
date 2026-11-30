export default function SkillCollectionStatus({ error, retry }) {
  return (
    <div className="skill-profile__panel skill-profile__storage">
      {error ? (
        <>
          <p role="alert">
            {error.code === 'unavailable'
              ? 'Local skill storage is unavailable. Check browser storage and try again.'
              : 'Saved skills could not be loaded. Try again to retrieve them.'}
          </p>
          <button type="button" onClick={retry}>Retry</button>
        </>
      ) : <p role="status">Loading saved skills…</p>}
    </div>
  )
}
