import { Boxes, CheckSquare, GitPullRequest, Home, MessageSquare, Network, ShieldCheck, Ticket, BookOpen, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** NavLink `end` matching */
  end?: boolean;
}
export interface NavSection {
  title: string;
  items: NavItem[];
}

export const navSections: NavSection[] = [
  {
    title: 'Work',
    items: [
      { to: '/', label: 'Home', icon: Home, end: true },
      { to: '/tickets', label: 'Tickets', icon: Ticket },
      { to: '/todos', label: 'To do', icon: CheckSquare },
    ],
  },
  {
    title: 'Review',
    items: [
      { to: '/prs', label: 'Pull requests', icon: GitPullRequest },
      { to: '/security', label: 'Security', icon: ShieldCheck },
    ],
  },
  {
    title: 'Explore',
    items: [
      { to: '/wiki', label: 'Knowledge base', icon: BookOpen },
      { to: '/galaxy', label: 'Galaxy', icon: Network },
      { to: '/office', label: 'Office', icon: Boxes },
      { to: '/chat', label: 'Chat', icon: MessageSquare },
    ],
  },
];
