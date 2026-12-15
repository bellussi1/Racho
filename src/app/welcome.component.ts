import {Component,output,computed,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {LucideAngularModule,ArrowRight,Check,Minus,Plus,ArrowUpRight,Receipt,WifiOff,QrCode} from 'lucide-angular';
import {money,parseMoney,split} from '../domain';
@Component({selector:'app-welcome',imports:[FormsModule,LucideAngularModule],templateUrl:'./welcome.component.html',styleUrl:'./welcome.component.scss'})
export class WelcomeComponent{
 readonly icons={ArrowRight,Check,Minus,Plus,ArrowUpRight,Receipt,WifiOff,QrCode};
 start=output<string>(); calculate=output<{total:number;count:number}>();
 count=signal(4);amount=signal('180,00');
 result=computed(()=>{try{
 const total=parseMoney(this.amount()), count=this.count();
 if(total<count||!Number.isInteger(count)||count<2||count>50)return null;
 const shares=Object.values(split(total,Object.fromEntries(Array.from({length:count},(_,i)=>['p'+i,1]))));
 const low=Math.min(...shares),extra=total-low*count;
 return {total,count,label:money(low),extra:extra?extra+' × '+money(low+1)+' e '+(count-extra)+' × '+money(low):''}
 }catch{return null}});
}
