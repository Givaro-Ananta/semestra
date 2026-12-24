'use client';
import {Route} from '../lib/content';
import {Shell} from './shared';
import {About,Team,TeamDetail,Testimonials,Packages,FAQ,Services,ServiceDetail,Portfolio,ProjectDetail,Blog,PostDetail,Contact,Directory,Policy,Order,Terms} from './editorial';
import {Shop,Cart,Checkout} from './commerce';
import {TaskHome} from './task-home';
import {OrderStatusPage} from './order-status';
import {Reviews} from './reviews';
export function SitePage({route}:{route:Route}){
 let node:React.ReactNode;
 switch(route.kind){
 case 'home':node=<TaskHome/>;break;
 case 'about':node=<About/>;break;
 case 'team':node=<Team/>;break;
 case 'team-detail':node=<TeamDetail route={route}/>;break;
 case 'testimonials':node=<Testimonials/>;break;
 case 'packages':node=<Packages/>;break;
 case 'faq':node=<FAQ/>;break;
 case 'services':node=<Services/>;break;
 case 'service':node=<ServiceDetail route={route}/>;break;
 case 'portfolio':node=<Portfolio/>;break;
 case 'project':node=<ProjectDetail route={route}/>;break;
 case 'shop':node=<main><Shop/></main>;break;
 case 'cart':node=<main><Cart/></main>;break;
 case 'checkout':node=<main><Checkout/></main>;break;
 case 'track':node=<OrderStatusPage/>;break;
 case 'reviews':node=<Reviews/>;break;
 case 'blog':node=<Blog/>;break;
 case 'post':node=<PostDetail route={route}/>;break;
 case 'contact':node=<Contact/>;break;
 case 'order':node=<Order/>;break;
 case 'terms':node=<Terms/>;break;
 case 'policy':node=<Policy/>;break;
 case 'search':node=<Directory search/>;break;
 default:node=<Directory/>;
 }
 return <Shell route={route}><div className="page-enter" key={route.path}>{node}</div></Shell>
}
