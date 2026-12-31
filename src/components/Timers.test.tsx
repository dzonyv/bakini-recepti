import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import CookingMode from "./CookingMode"
import TimerProvider, { StepText } from "./Timers"

describe("step timers", () => {
  it("keeps apart recipes that share a title", async () => {
    const user = userEvent.setup()
    render(
      <TimerProvider>
        <p data-testid="first">
          <StepText text="Peći 40 minuta." recipeId="r1" title="Pita" step={1} />
        </p>
        <p data-testid="second">
          <StepText text="Peći 40 minuta." recipeId="r2" title="Pita" step={1} />
        </p>
      </TimerProvider>,
    )

    await user.click(within(screen.getByTestId("first")).getByRole("button", { name: "Pokreni tajmer: 40 minuta" }))

    // The other recipe's step is still free to start its own timer.
    const second = within(screen.getByTestId("second")).getByRole("button", { name: "Pokreni tajmer: 40 minuta" })
    await user.click(second)

    expect(within(screen.getByRole("list", { name: "Tajmeri" })).getAllByRole("timer")).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: "+ još 1 tajmer" }))
    expect(within(screen.getByRole("list", { name: "Tajmeri" })).getAllByRole("timer")).toHaveLength(2)
  })

  it("shows the timer started in the recipe again while cooking it", async () => {
    const user = userEvent.setup()
    render(
      <TimerProvider>
        <StepText text="Peći 40 minuta." recipeId="r1" title="Pita" step={1} />
        <CookingMode recipeId="r1" title="Pita" ingredients={[]} steps={["Peći 40 minuta."]} onClose={() => {}} />
      </TimerProvider>,
    )

    await user.click(screen.getAllByRole("button", { name: "Pokreni tajmer: 40 minuta" })[0])

    const cooking = screen.getByRole("dialog", { name: "Kuvanje: Pita" })
    expect(within(cooking).getByRole("button", { name: /^Tajmer 40 minuta već radi/ })).toBeInTheDocument()
  })
})

describe("joined durations", () => {
  it("starts one timer for an hour and 20 minutes", async () => {
    const user = userEvent.setup()
    render(
      <TimerProvider>
        <StepText text="Kuvati sat i 20 minuta." recipeId="r1" title="Pasulj" step={1} />
      </TimerProvider>,
    )

    expect(screen.getAllByRole("button")).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: "Pokreni tajmer: sat i 20 minuta" }))

    expect(screen.getByRole("timer")).toHaveTextContent("1:20:00")
    expect(screen.getByText("Korak 1 · sat i 20 minuta")).toBeInTheDocument()
  })
})

describe("cooking mode", () => {
  it("stays on an existing step when the recipe loses steps", async () => {
    const user = userEvent.setup()
    const close = () => {}
    const { rerender } = render(
      <CookingMode recipeId="r1" title="Pita" ingredients={[]} steps={["Prvi.", "Drugi.", "Treći."]} onClose={close} />,
      { wrapper: TimerProvider },
    )
    await user.click(screen.getByRole("button", { name: "Sledeći" }))
    await user.click(screen.getByRole("button", { name: "Sledeći" }))
    expect(screen.getByRole("heading", { name: "Korak 3 od 3" })).toBeInTheDocument()
    expect(screen.queryByText("Recept je izmenjen.")).not.toBeInTheDocument()

    rerender(<CookingMode recipeId="r1" title="Pita" ingredients={[]} steps={["Prvi.", "Drugi."]} onClose={close} />)

    expect(screen.getByRole("heading", { name: "Korak 2 od 2" })).toBeInTheDocument()
    expect(screen.getByText("Drugi.")).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("Recept je izmenjen.")
    expect(screen.getByRole("button", { name: "Gotovo" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Prethodni" }))
    expect(screen.getByRole("heading", { name: "Korak 1 od 2" })).toBeInTheDocument()
  })
})
