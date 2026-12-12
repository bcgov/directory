import { createFileRoute } from '@tanstack/react-router'
import ComingSoon from '@/components/ComingSoon'

// TODO(GPD-29): replace with the Check a contact form and its endpoint.
export const Route = createFileRoute('/check-a-contact')({
  component: () => (
    <ComingSoon
      title="Check if a contact is real"
      lede="Scammers sometimes pretend to be government employees. Use this page to check an email address or phone number before you share information or make a payment."
    />
  ),
})
