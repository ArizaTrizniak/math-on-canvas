'use client'

import { useAuthContext } from '@/lib/auth/authContext'
import UserMenu from '@/common/widgets/UserMenu/UserMenu'

export function SignedInMenu() {
    const { user } = useAuthContext()
    return user ? <UserMenu displayName={user.displayName} /> : null
}
