import Dashboard from './pages/Dashboard';
import SubmitTicket from './pages/SubmitTicket';
import MyTickets from './pages/MyTickets';
import AllTickets from './pages/AllTickets';
import TicketDetails from './pages/TicketDetails';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Developer from './pages/Developer';
import Layout from './Layout.jsx';


export const PAGES = {
    "Dashboard": Dashboard,
    "SubmitTicket": SubmitTicket,
    "MyTickets": MyTickets,
    "AllTickets": AllTickets,
    "TicketDetails": TicketDetails,
    "Analytics": Analytics,
    "Settings": Settings,
    "Developer": Developer,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: Layout,
};