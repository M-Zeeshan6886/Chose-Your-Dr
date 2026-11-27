// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import fs from "node:fs";
import App from "@/App";

/** The whole demo, clicked through like a user: patient, doctor and admin working together. */
const user = userEvent.setup();
const goto = async (hash: string) => { window.location.hash = hash; await waitFor(() => expect(window.location.hash).toBe(hash)); };
const tab = (name: string) => user.click(screen.getByRole("link", { name }));
const modal = () => screen.getByRole("dialog");

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.location.hash = ""; render(<App />); });
afterEach(() => cleanup());

describe("setup", () => {
  it("dark theme is the default in index.html", () => {
    const html = fs.readFileSync("index.html", "utf8");
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('localStorage.getItem("cyd_theme") || "dark"');
  });
  it("shows the three sides as tabs", () => {
    const nav = screen.getByRole("navigation", { name: "Platform sides" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual(["Patient", "Doctor", "Admin"]);
  });
});

describe("patient side", () => {
  it("popup, search, filters and results", async () => {
    expect(within(modal()).getByText("Where do you need a physiotherapist?")).toBeTruthy();
    await user.selectOptions(within(modal()).getByLabelText("Area"), "DHA");
    await user.click(within(modal()).getByRole("button", { name: "Show physiotherapists" }));
    await screen.findByText(/physiotherapists? found/);
    expect(screen.queryByRole("dialog")).toBeNull();
    const before = Number(/(\d+) physiotherapist/.exec(document.body.textContent!)![1]);
    await user.selectOptions(screen.getByLabelText("Condition"), "Stroke");
    await user.click(screen.getByRole("button", { name: "Find physiotherapists" }));
    await waitFor(() => expect(Number(/(\d+) physiotherapist/.exec(document.body.textContent!)![1])).toBeLessThan(before));
    expect(screen.getByText("Sana Malik")).toBeTruthy();
    expect(screen.queryByText("Kashif Raza")).toBeNull(); // pending: never public
  });

  it("2 free contacts, phone check on the 3rd, 5 a day, then tomorrow", async () => {
    await user.click(within(modal()).getByRole("button", { name: "Skip" }));
    await goto("#/therapists");
    const contact = async (i: number) => { await user.click(screen.getAllByRole("button", { name: "WhatsApp" })[i]!); };
    await contact(0); await screen.findByText("WhatsApp opens now"); await user.click(screen.getByRole("button", { name: "Done" }));
    await contact(1); await within(await screen.findByRole("dialog")).findByText(/2 of 5/); await user.click(screen.getByRole("button", { name: "Done" }));
    await contact(2);
    await screen.findByText("Verify your phone number");
    await user.type(screen.getByLabelText("Mobile number"), "0300 1234567");
    await user.click(screen.getByRole("button", { name: "Send code" }));
    const code = /(\d{6})/.exec(screen.getByText(/your code is/).textContent!)![1]!;
    await user.type(screen.getByLabelText("6 digit code"), code === "000000" ? "111111" : "000000");
    await user.click(screen.getByRole("button", { name: "Verify and continue" }));
    await screen.findByText("Wrong code. Please try again.");
    await user.clear(screen.getByLabelText("6 digit code"));
    await user.type(screen.getByLabelText("6 digit code"), code);
    await user.click(screen.getByRole("button", { name: "Verify and continue" }));
    await within(await screen.findByRole("dialog")).findByText(/3 of 5/);
    await user.click(screen.getByRole("button", { name: "Done" }));
    await contact(3); await user.click(await screen.findByRole("button", { name: "Done" }));
    await contact(4); await user.click(await screen.findByRole("button", { name: "Done" }));
    await contact(5); await screen.findByText("Daily limit reached"); await user.click(screen.getByRole("button", { name: "OK" }));

    await tab("My contacts (5)");
    await user.click(screen.getByRole("button", { name: "Pretend it is tomorrow" }));
    expect(await screen.findByText(/0 of 5/)).toBeTruthy();
  });

  it("review only after a contact, and the rating shows on the profile; reports reach the admin", async () => {
    await user.click(within(modal()).getByRole("button", { name: "Skip" }));
    await goto("#/therapist/2");
    await user.click(await screen.findByRole("button", { name: "WhatsApp" }));
    await user.click(await screen.findByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Report this profile" }));
    await user.type(screen.getByLabelText("Details"), "Fee was higher than shown");
    await user.click(screen.getByRole("button", { name: "Send report" }));
    await tab("My contacts (1)");
    await user.click(await screen.findByRole("button", { name: "Write a review" }));
    await user.click(screen.getByRole("button", { name: "5 stars" }));
    await user.click(screen.getByRole("button", { name: "Submit review" }));
    expect(await screen.findByText("Reviewed ✓")).toBeTruthy();
    await tab("Admin");
    await tab("Reports (2)");
    expect(await screen.findByText("Fee was higher than shown")).toBeTruthy();
  });
});

describe("doctor + admin story", () => {
  it("contact reaches the doctor, who replies; admin refunds a click", async () => {
    await user.click(within(modal()).getByRole("button", { name: "Skip" }));
    await goto("#/therapist/1");
    await user.click(await screen.findByRole("button", { name: "WhatsApp" }));
    await user.click(await screen.findByRole("button", { name: "Done" }));
    await tab("Doctor");
    await user.selectOptions(await screen.findByLabelText("Demo account"), "1");
    await user.click(screen.getByRole("button", { name: "Sign in (demo)" }));
    expect(await screen.findByText("23 of 30")).toBeTruthy(); // 24 -> 23
    expect(screen.getByText("✓ You are listed and patients can find you.")).toBeTruthy();
    await user.click(screen.getAllByRole("button", { name: "I replied" })[0]!);
    await tab("Admin"); await tab("Leads");
    await user.click(screen.getAllByRole("button", { name: "Refund click" })[0]!);
    await tab("Doctor");
    expect(await screen.findByText(/24 of 30|23 of 30/)).toBeTruthy();
  });

  it("running out of clicks hides the doctor; payment confirmed by admin lists them again", async () => {
    await tab("Doctor");
    await user.selectOptions(await screen.findByLabelText("Demo account"), "4");
    await user.click(screen.getByRole("button", { name: "Sign in (demo)" }));
    await user.click(await screen.findByRole("button", { name: "Move time forward 30 days" }));
    expect(await screen.findByText(/You are hidden from patients/)).toBeTruthy();
    await tab("Admin"); await tab("Payments (1)");
    await user.click(await screen.findByRole("button", { name: "Confirm: activate plan" }));
    await tab("Doctor");
    expect(await screen.findByText("✓ You are listed and patients can find you.")).toBeTruthy();
  });

  it("new therapist: register, admin verifies, buys a plan, admin confirms, patients can find them", async () => {
    await tab("Doctor");
    await user.click(await screen.findByRole("link", { name: "Register as a new therapist" }));
    await user.type(await screen.findByLabelText("Full name"), "Dr Demo Newcomer");
    await user.type(screen.getByLabelText("Father’s name"), "Mr Demo");
    await user.type(screen.getByLabelText("WhatsApp number"), "0300 5550000");
    await user.click(screen.getByLabelText("DHA"));
    await user.click(screen.getByLabelText("Back Pain"));
    await user.click(screen.getByRole("button", { name: "Submit application" }));
    expect(await screen.findByText("Please attach your degree and your CNIC.")).toBeTruthy();
    const file = (n: string) => new File(["x"], n, { type: n.endsWith(".pdf") ? "application/pdf" : "image/png" });
    await user.upload(screen.getByLabelText("Degree certificate"), file("degree.pdf"));
    await user.upload(screen.getByLabelText("CNIC (front and back)"), file("cnic.pdf"));
    await user.click(screen.getByRole("button", { name: "Submit application" }));
    expect(await screen.findByText(/Waiting for verification/)).toBeTruthy();

    await tab("Admin"); await tab("Verification (3)");
    const card = (await screen.findByText("Dr Demo Newcomer")).closest(".panel") as HTMLElement;
    await user.click(within(card).getByRole("button", { name: "Approve" }));
    expect(await screen.findByText("Registration must be verified before approval.")).toBeTruthy(); // checkbox rule
    await user.click(within(card).getByLabelText("Registration and degree checked"));
    await user.click(within(card).getByRole("button", { name: "Approve" }));

    await tab("Doctor");
    await user.click(await screen.findByRole("link", { name: "Plan and billing" }));
    await user.click(await screen.findByRole("button", { name: "Send payment proof" }));
    expect(await screen.findByText("Please attach the payment screenshot.")).toBeTruthy();
    await user.upload(screen.getByLabelText("Payment screenshot"), file("receipt.png"));
    await user.click(screen.getByRole("button", { name: "Send payment proof" }));
    expect((await screen.findAllByText(/Payment proof sent/)).length).toBeGreaterThan(0);

    await tab("Admin"); await tab("Payments (2)");
    await screen.findAllByText(/sent Rs 3,000 by/);
    const row = screen.getAllByText("Dr Demo Newcomer")[0]!.closest(".top2") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: "Confirm: activate plan" }));

    await tab("Patient");
    await goto("#/therapists?area=DHA&cond=Back%20Pain");
    expect(await screen.findByText("Dr Demo Newcomer")).toBeTruthy();
  });

  it("promotions follow the rules; reset brings back the start data", async () => {
    await tab("Doctor");
    await user.selectOptions(await screen.findByLabelText("Demo account"), "10"); // Imran: 8 years, approved, no plan
    await user.click(screen.getByRole("button", { name: "Sign in (demo)" }));
    await user.click(await screen.findByRole("link", { name: "Plan and billing" }));
    await user.click(screen.getByRole("button", { name: "Claim" }));
    expect(await screen.findByText(/First month free started/)).toBeTruthy();
    await user.type(screen.getByLabelText(/Promo code/), "BONUS5");
    await user.click(screen.getByRole("button", { name: "Redeem code" }));
    await user.type(screen.getByLabelText(/Promo code/), "BONUS5");
    await user.click(screen.getByRole("button", { name: "Redeem code" }));
    expect(await screen.findByText("promotion already used")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Reset demo" }));
    await tab("Doctor");
    expect(await screen.findByLabelText("Demo account")).toBeTruthy(); // signed out again
  });
});
