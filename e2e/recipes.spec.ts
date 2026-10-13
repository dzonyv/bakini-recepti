import { test, expect } from "@playwright/test"

import { randomUUID } from "node:crypto"

test("register, create, search, favorite, refresh session, update, delete and log out", async ({
  page,
}, testInfo) => {
  const email = `e2e-${randomUUID()}@example.invalid`

  const password = randomUUID() + "aA1!"

  const title = `Probni pasulj ${randomUUID().slice(0, 8)}`

  const errors: string[] = []

  page.on("pageerror", (error) => errors.push(error.message))

  await page.goto("/")

  await page.getByRole("button", { name: /Nemate nalog/ }).click()

  await page.getByLabel("Ime", { exact: true }).fill("Test kuvar")

  await page.getByLabel("Email", { exact: true }).fill(email)

  await page.getByLabel("Lozinka", { exact: true }).fill(password)

  await page.getByRole("button", { name: "Registruj se", exact: true }).click()

  await expect(
    page.getByRole("heading", { name: "Najnoviji recepti" }),
  ).toBeVisible()

  await page.getByRole("button", { name: "Dodaj", exact: true }).click()

  await page.getByLabel("Naziv recepta").fill(title)

  await page

    .getByRole("combobox", { name: "Kategorija", exact: true })

    .selectOption({ index: 1 })

  await page.getByLabel("Pretraga sastojaka").fill("so")

  await page.getByRole("button", { name: "Traži sastojke" }).click()

  await page.getByRole("button", { name: "+ So", exact: true }).click()

  await page.getByLabel("Količina za So", { exact: true }).fill("1.5")

  await page.getByLabel("Jedinica za So", { exact: true }).fill("g")

  await page

    .getByLabel("Korak 1", { exact: true })

    .fill("Skuvati pasulj i posoliti.")

  await page.getByRole("button", { name: "Sačuvaj recept" }).click()

  await expect(
    page.getByRole("heading", { name: title, exact: true }),
  ).toBeVisible()

  await page

    .getByRole("button", { name: "Dodaj u omiljene", exact: true })

    .click()

  await expect(
    page.getByRole("button", { name: "Ukloni iz omiljenih", exact: true }),
  ).toBeVisible()

  await page.getByRole("button", { name: "Omiljeni", exact: true }).click()

  await expect(
    page.getByRole("button", { name: title, exact: true }),
  ).toBeVisible()

  await page.reload()

  await expect(
    page.getByRole("heading", { name: "Najnoviji recepti" }),
  ).toBeVisible()

  await page.getByRole("button", { name: "Recepti", exact: true }).click()

  await page.getByLabel("Pretraga", { exact: true }).fill(title)

  await page.getByRole("button", { name: "Pretraži", exact: true }).click()

  await page.getByRole("button", { name: title, exact: true }).click()

  await page.getByRole("button", { name: "Izmeni recept" }).click()

  await page.getByLabel("Naziv recepta").fill(title + " izmenjen")

  await page.getByRole("button", { name: "Sačuvaj recept" }).click()

  await expect(
    page.getByRole("heading", { name: title + " izmenjen", exact: true }),
  ).toBeVisible()

  await page

    .getByRole("button", { name: "Ukloni iz omiljenih", exact: true })

    .click()

  await expect(
    page.getByRole("button", { name: "Dodaj u omiljene", exact: true }),
  ).toBeVisible()

  await page.getByRole("button", { name: "Omiljeni", exact: true }).click()

  await expect(
    page.getByRole("heading", { name: "Još nema omiljenih" }),
  ).toBeVisible()

  await page.getByRole("button", { name: "Recepti", exact: true }).click()

  await expect(
    page.getByRole("button", { name: title + " izmenjen", exact: true }),
  ).toBeVisible()

  await page.screenshot({
    path: testInfo.outputPath("recipes.png"),

    fullPage: true,
  })

  await page

    .getByRole("button", { name: title + " izmenjen", exact: true })

    .click()

  await page.getByRole("button", { name: "Obriši recept", exact: true }).click()

  await page.getByRole("button", { name: "Da, obriši", exact: true }).click()

  await expect(
    page.getByRole("button", { name: title + " izmenjen", exact: true }),
  ).toHaveCount(0)

  await page.getByRole("button", { name: "Profil", exact: true }).click()

  await expect(page.getByText(email, { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Odjavi se", exact: true }).click()

  await expect(
    page.getByRole("button", { name: "Prijavi se", exact: true }),
  ).toBeVisible()

  await page.reload()

  await expect(
    page.getByRole("button", { name: "Prijavi se", exact: true }),
  ).toBeVisible()

  await page.getByLabel("Email", { exact: true }).fill(email)

  await page.getByLabel("Lozinka", { exact: true }).fill(password)

  await page.getByRole("button", { name: "Prijavi se", exact: true }).click()

  await expect(
    page.getByRole("heading", { name: "Najnoviji recepti" }),
  ).toBeVisible()

  await page.getByRole("button", { name: "Profil", exact: true }).click()

  await page.getByRole("button", { name: "Moja ostava" }).click()

  await page.getByLabel("Pretraži katalog sastojaka").fill("so")

  await page.getByRole("button", { name: "Traži", exact: true }).click()

  await page.getByRole("button", { name: "+ So", exact: true }).click()

  await expect(page.getByRole("button", { name: "Ukloni So" })).toBeVisible()

  await page.reload()

  await page.getByRole("button", { name: "Profil", exact: true }).click()

  await page.getByRole("button", { name: "Moja ostava" }).click()

  await expect(page.getByRole("button", { name: "Ukloni So" })).toBeVisible()

  expect(errors).toEqual([])
})
