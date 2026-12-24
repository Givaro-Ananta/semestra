'use client';
import {Route} from '../lib/content';
import {Shell} from './shared';
import {Home,About,Team,TeamDetail,Testimonials,Packages,FAQ,Services,ServiceDetail,Portfolio,ProjectDetail,Blog,PostDetail,Contact,Directory,Policy,Order,Terms} from './editorial';
import {Shop,ProductDetail,Cart,Checkout} from './commerce';
import {TaskHome} from './task-home';
export function SitePage({route}:{route:Route}){
 let node:React.ReactNode;
 switch(route.kind){
 case 'home':node=route.path==='/'?<TaskHome/>:<Home route={route}/>;break;
 case 'about':node=<About/>;break;
 case 'team':node=<Team route={route}/>;break;
 case 'team-detail':node=<TeamDetail route={route}/>;break;
 case 'testimonials':node=<Testimonials route={route}/>;break;
 case 'packages':node=<Packages/>;break;
 case 'faq':node=<FAQ/>;break;
 case 'services':node=<Services route={route}/>;break;
 case 'service':node=<ServiceDetail route={route}/>;break;
 case 'portfolio':node=<Portfolio route={route}/>;break;
 case 'project':node=<ProjectDetail route={route}/>;break;
 case 'shop':node=<main><Shop route={route}/></main>;break;
 case 'product':node=<main><ProductDetail route={route}/></main>;break;
 case 'cart':node=<main><Cart/></main>;break;
 case 'checkout':node=<main><Checkout/></main>;break;
 case 'blog':node=<Blog route={route}/>;break;
 case 'post':node=<PostDetail route={route}/>;break;
 case 'contact':node=<Contact/>;break;
 case 'order':node=<Order/>;break;
 case 'terms':node=<Terms/>;break;
 case 'policy':node=<Policy/>;break;
 case 'search':node=<Directory search/>;break;
 default:node=<Directory/>;
 }
 return <Shell route={route}><div key={route.path}>{node}</div></Shell>
}
