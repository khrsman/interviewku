import { Link } from 'react-router-dom'

interface NavbarProps {
  email: string
  onSignOut: () => void
}

export default function Navbar({ email, onSignOut }: NavbarProps) {
  return (
    <header className="border-b border-gray-800 bg-gray-950">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link to="/" className="text-xl font-bold tracking-tight text-white">
          InterviewKu
        </Link>
        <div className="flex items-center gap-4">
          <span className="hidden text-sm text-gray-400 sm:block">{email}</span>
          <button
            onClick={onSignOut}
            className="rounded-lg bg-gray-800 px-4 py-2 text-sm text-gray-300 hover:bg-gray-700"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  )
}
