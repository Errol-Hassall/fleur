import { expect, test } from '@playwright/test'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

test.describe.serial('Fleur garden journal', () => {
  let lemonUrl = ''
  let mysteryUrl = ''

  test('first launch sets up the garden', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'Welcome to Fleur' }),
    ).toBeVisible()
    await page.getByLabel('Garden name').fill('Test garden')
    await page.getByLabel('Where is it?').fill('Back yard, Adelaide')
    await page.getByLabel(/Moderate frost/).check()
    await page.getByRole('button', { name: 'Set up my garden' }).click()

    await expect(
      page.getByRole('heading', { name: 'Test garden' }),
    ).toBeVisible()
    await expect(page.getByText(/Moderate frost/).first()).toBeVisible()
  })

  test('logging a lemon shows a tough zone warning', async ({ page }) => {
    await page.goto('/plants/new')
    await page.getByLabel('Search the catalog').fill('lemon')
    await page.getByRole('button', { name: /Lemon/ }).first().click()

    await expect(
      page.getByText(/Rated down to 2°C/).first(),
    ).toBeVisible()
    await page.getByLabel('Name', { exact: true }).fill('Patio lemon')
    await page.getByLabel('Spot or bed').fill('Front porch')
    await page.getByRole('button', { name: 'Save plant' }).click()

    await expect(page.getByRole('heading', { name: 'Patio lemon' })).toBeVisible()
    await expect(page.getByText(/may not survive it/).first()).toBeVisible()
    await expect(page.getByText('Tough in your zone').first()).toBeVisible()
    lemonUrl = new URL(page.url()).pathname
  })

  test('indoor plants skip the frost check', async ({ page }) => {
    await page.goto('/plants/new')
    await page.getByLabel('Search the catalog').fill('basil')
    await page.getByRole('button', { name: /Basil/ }).first().click()
    await page.getByLabel('Indoor or outdoor').selectOption('indoor')
    await page.getByLabel('Name', { exact: true }).fill('Window basil')

    await expect(
      page.getByText('Indoor plant — frost is not a factor.'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Save plant' }).click()

    await expect(
      page.getByRole('heading', { name: 'Window basil' }),
    ).toBeVisible()
    await expect(page.getByText('Indoor plant').first()).toBeVisible()
  })

  test('manual plants without tolerance stay unknown', async ({ page }) => {
    await page.goto('/plants/new')
    await page.getByRole('button', { name: /Add manually/ }).click()
    await expect(page.getByText('Unknown fit').first()).toBeVisible()
    await expect(
      page.getByText(/check the plant label/).first(),
    ).toBeVisible()

    await page.getByLabel('Name', { exact: true }).fill('Mystery plant')
    await page.getByLabel('Planted on').fill('2026-12-01')
    await page.getByLabel('Water every (days)').fill('2')
    await page.getByRole('button', { name: 'Save plant' }).click()

    await expect(
      page.getByRole('heading', { name: 'Mystery plant' }),
    ).toBeVisible()
    await expect(page.getByText('Unknown fit').first()).toBeVisible()
    mysteryUrl = new URL(page.url()).pathname
  })

  test('dashboard lists overdue care and logs it done', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('Mystery plant').first()).toBeVisible()
    await expect(page.getByText(/6 days late/).first()).toBeVisible()
    await page.getByRole('button', { name: 'Watered' }).click()
    await expect(
      page.getByText('Nothing needs watering or feeding today.'),
    ).toBeVisible()
    await expect(page.getByText(/Watered.*Mystery plant/)).toBeVisible()
  })

  test('a wrap-across-year favourite is suggested for replanting', async ({
    page,
  }) => {
    await page.goto('/plants/new')
    await page.getByLabel('Search the catalog').fill('marigold')
    await page.getByRole('button', { name: /Marigold/ }).first().click()
    await page.getByLabel('Name', { exact: true }).fill('Balcony marigold')
    await page.getByLabel('Favourite').check()
    await page.getByRole('button', { name: 'Save plant' }).click()
    await expect(
      page.getByRole('heading', { name: 'Balcony marigold' }),
    ).toBeVisible()

    await page.goto('/')
    const replant = page
      .locator('section')
      .filter({ hasText: 'Time to replant' })
    await expect(replant.getByText('Balcony marigold')).toBeVisible()
    await expect(replant.getByText('Balcony marigold')).toBeVisible()
    await expect(replant.getByText(/Oct–Jan/)).toBeVisible()
    await expect(replant.getByText('In season now').first()).toBeVisible()
  })

  test('progress photos round-trip through the database', async ({ page }) => {
    expect(lemonUrl).not.toBe('')
    await page.goto(lemonUrl)
    await page.getByLabel('Add photos').setInputFiles({
      name: 'progress.png',
      mimeType: 'image/png',
      buffer: PNG,
    })
    await page.getByLabel('Caption (optional)').fill('First true leaves')
    await page.getByRole('button', { name: 'Upload photos' }).click()

    await expect(
      page.getByRole('img', { name: 'First true leaves' }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('img', { name: 'First true leaves' }),
    ).toBeVisible()

    expect(mysteryUrl).not.toBe('')
  })

  test('a seed-packet photo sits beside the plant profile', async ({ page }) => {
    expect(lemonUrl).not.toBe('')
    await page.goto(lemonUrl)
    await page.getByLabel('Add packet photo').setInputFiles({
      name: 'packet.png',
      mimeType: 'image/png',
      buffer: PNG,
    })
    await page.getByRole('button', { name: 'Save photo' }).click()

    await expect(
      page.getByRole('img', {
        name: 'Seed packet or plant tag for Patio lemon',
      }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Plant profile' }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('img', {
        name: 'Seed packet or plant tag for Patio lemon',
      }),
    ).toBeVisible()
  })

  test('catalog safety warnings are prominent', async ({ page }) => {
    await page.goto('/catalog/tomato')
    await expect(page.getByText('Poisonous to pets').first()).toBeVisible()
    await expect(
      page.getByText(/flagged poisonous to pets/),
    ).toBeVisible()

    await page.goto('/catalog/potato')
    await expect(page.getByText('Poisonous to humans').first()).toBeVisible()
    await expect(page.getByText('Poisonous to pets').first()).toBeVisible()
    await expect(
      page.getByText(/flagged poisonous to humans and pets/),
    ).toBeVisible()

    await page.goto('/catalog/marigold')
    await expect(
      page.getByText(/Poisonous to pets — keep it out of reach/),
    ).toBeVisible()
    await expect(page.getByText(/Not confirmed for humans/)).toBeVisible()
    await expect(page.getByText('Toxicity not confirmed')).toHaveCount(0)
  })
})
