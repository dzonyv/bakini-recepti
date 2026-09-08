import { useState } from "react"

export default function Pantry({
  items,
  setItems,
}: {
  items: string[]

  setItems: React.Dispatch<React.SetStateAction<string[]>>
}) {
  const [name, setName] = useState("")

  return (
    <section>
      <h1>Moja ostava</h1>
      <p className="muted">
        Lokalna beleška za ovu posetu. Stavke se još ne čuvaju na nalogu.
      </p>
      <form
        className="panel search-row"
        onSubmit={(e) => {
          e.preventDefault()

          const value = name.trim()

          if (value && !items.includes(value))
            setItems((old) => [...old, value])

          setName("")
        }}
      >
        <label>
          Sastojak
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
          />
        </label>
        <button type="submit" className="primary">
          Dodaj u ostavu
        </button>
      </form>
      <ul className="panel ingredients">
        {items.map((item) => (
          <li key={item}>
            {item}{" "}
            <button
              aria-label={`Ukloni ${item}`}
              onClick={() =>
                setItems((old) => old.filter((value) => value !== item))
              }
            >
              Ukloni
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
