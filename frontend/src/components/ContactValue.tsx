const isEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value)

/** A contact value, as a `mailto:` link when it is an email address. */
export default function ContactValue({ value }: Readonly<{ value: string }>) {
  return isEmail(value) ? <a href={`mailto:${value}`}>{value}</a> : value
}
