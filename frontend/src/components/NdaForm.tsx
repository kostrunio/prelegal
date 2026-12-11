"use client";

import type { ReactNode } from "react";
import type { NdaFormValues, PartyDetails } from "@/lib/nda/types";

interface Props {
  values: NdaFormValues;
  onChange: (values: NdaFormValues) => void;
}

const inputClass =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:bg-stone-100 disabled:text-stone-400";

/** The key information for the Mutual NDA cover page. */
export function NdaForm({ values, onChange }: Props) {
  const set = <K extends keyof NdaFormValues>(key: K, value: NdaFormValues[K]) =>
    onChange({ ...values, [key]: value });

  const setParty = (index: 0 | 1, key: keyof PartyDetails, value: string) => {
    const parties: NdaFormValues["parties"] = [...values.parties];
    parties[index] = { ...parties[index], [key]: value };
    onChange({ ...values, parties });
  };

  return (
    <form className="space-y-8" onSubmit={(e) => e.preventDefault()}>
      <Section title="Agreement">
        <Field label="Purpose" hint="How Confidential Information may be used">
          <textarea
            className={inputClass}
            rows={3}
            value={values.purpose}
            onChange={(e) => set("purpose", e.target.value)}
          />
        </Field>
        <Field label="Effective Date">
          <input
            type="date"
            className={inputClass}
            value={values.effectiveDate}
            onChange={(e) => set("effectiveDate", e.target.value)}
          />
        </Field>
      </Section>

      <Section title="Terms">
        <TermChoice
          legend="MNDA Term"
          hint="The length of this MNDA"
          name="mndaTerm"
          fixedSelected={values.mndaTermType === "fixed"}
          years={values.mndaTermYears}
          fixedLabel="Expires after a number of years"
          openLabel="Continues until terminated"
          onSelect={(fixed) => set("mndaTermType", fixed ? "fixed" : "untilTerminated")}
          onYears={(years) => set("mndaTermYears", years)}
        />
        <TermChoice
          legend="Term of Confidentiality"
          hint="How long Confidential Information is protected"
          name="confidentialityTerm"
          fixedSelected={values.confidentialityType === "fixed"}
          years={values.confidentialityYears}
          fixedLabel="A number of years (trade secrets stay protected while they remain trade secrets)"
          openLabel="In perpetuity"
          onSelect={(fixed) => set("confidentialityType", fixed ? "fixed" : "perpetual")}
          onYears={(years) => set("confidentialityYears", years)}
        />
      </Section>

      <Section title="Governing Law & Jurisdiction">
        <Field label="Governing Law" hint="A US state, e.g. Delaware">
          <input
            className={inputClass}
            value={values.governingLaw}
            onChange={(e) => set("governingLaw", e.target.value)}
          />
        </Field>
        <Field label="Jurisdiction" hint="City or county and state, e.g. courts located in New Castle, DE">
          <input
            className={inputClass}
            value={values.jurisdiction}
            onChange={(e) => set("jurisdiction", e.target.value)}
          />
        </Field>
        <Field label="MNDA Modifications" hint="Optional changes to the Standard Terms">
          <textarea
            className={inputClass}
            rows={3}
            value={values.modifications}
            onChange={(e) => set("modifications", e.target.value)}
          />
        </Field>
      </Section>

      {([0, 1] as const).map((index) => (
        <Section key={index} title={`Party ${index + 1}`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Print Name">
              <input
                className={inputClass}
                value={values.parties[index].name}
                onChange={(e) => setParty(index, "name", e.target.value)}
              />
            </Field>
            <Field label="Title">
              <input
                className={inputClass}
                value={values.parties[index].title}
                onChange={(e) => setParty(index, "title", e.target.value)}
              />
            </Field>
          </div>
          <Field label="Company">
            <input
              className={inputClass}
              value={values.parties[index].company}
              onChange={(e) => setParty(index, "company", e.target.value)}
            />
          </Field>
          <Field label="Notice Address" hint="Email or postal address">
            <textarea
              className={inputClass}
              rows={2}
              value={values.parties[index].noticeAddress}
              onChange={(e) => setParty(index, "noticeAddress", e.target.value)}
            />
          </Field>
        </Section>
      ))}
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 text-xs font-semibold tracking-wider text-stone-500 uppercase">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-stone-800">{label}</span>
      {hint && <span className="block text-xs text-stone-500">{hint}</span>}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

interface TermChoiceProps {
  legend: string;
  hint: string;
  name: string;
  fixedSelected: boolean;
  years: string;
  fixedLabel: string;
  openLabel: string;
  onSelect: (fixed: boolean) => void;
  onYears: (years: string) => void;
}

/** A choice between a fixed number of years and an open-ended term. */
function TermChoice(props: TermChoiceProps) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-stone-800">{props.legend}</legend>
      <span className="block text-xs text-stone-500">{props.hint}</span>
      <div className="mt-2 space-y-2 text-sm">
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name={props.name}
            className="mt-1 accent-indigo-600"
            checked={props.fixedSelected}
            onChange={() => props.onSelect(true)}
          />
          <span>{props.fixedLabel}</span>
        </label>
        <label className="ml-6 flex items-center gap-2">
          <input
            type="number"
            min={1}
            step={1}
            aria-label={`${props.legend} in years`}
            className={`${inputClass} w-20`}
            value={props.years}
            disabled={!props.fixedSelected}
            onChange={(e) => props.onYears(e.target.value)}
          />
          <span className="text-stone-600">year(s)</span>
        </label>
        <label className="flex items-start gap-2">
          <input
            type="radio"
            name={props.name}
            className="mt-1 accent-indigo-600"
            checked={!props.fixedSelected}
            onChange={() => props.onSelect(false)}
          />
          <span>{props.openLabel}</span>
        </label>
      </div>
    </fieldset>
  );
}
