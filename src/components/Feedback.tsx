import { ApiError, errorMessage } from "../api/client"

export default function Feedback({
  error,
  retry,
}: {
  error: unknown
  retry?: () => void
}) {
  return (
    <div role="alert" className="notice error">
      <p>{errorMessage(error)}</p>
      {error instanceof ApiError && error.fields.length > 0 && (
        <ul>
          {error.fields.map((field) => (
            <li key={field}>{field}</li>
          ))}
        </ul>
      )}
      {retry && (
        <button type="button" onClick={retry}>
          Pokušaj ponovo
        </button>
      )}
    </div>
  )
}
