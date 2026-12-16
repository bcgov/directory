const isEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value)

export default function ContactValue({ value }: Readonly<{ value: string }>) {
  return isEmail(value) ? <a href={`mailto:${value}`}>{value}</a> : value
}
