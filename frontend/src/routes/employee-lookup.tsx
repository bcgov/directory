import { createFileRoute } from '@tanstack/react-router'
import ComingSoon from '@/components/ComingSoon'

export const Route = createFileRoute('/employee-lookup')({
  component: () => (
    <ComingSoon
      title="Employee lookup"
      lede="Find a specific employee's work contact information. To protect employees from scams and harassment, detailed contact information is only shown to people who sign in."
    />
  ),
})
