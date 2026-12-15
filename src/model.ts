export interface Person {id:string; name:string; userId?:string}
export interface Expense {
 id:string; title:string; date:string; category:string; total:number; paid:Record<string,number>; shares:Record<string,number>; voided:boolean; authorId:string;
 notes?:string; method?:string; weights?:Record<string,number>; items?:{name:string,quantity:number,unit:number,people:string[]}[]; discount?:number; extra?:number
}
export interface Settlement {id:string; from:string; to:string; amount:number; status:'pending'|'confirmed'|'disputed'|'reversed'; date:string}
export interface Group {
 id:string; name:string; type:string; people:Person[]; expenses:Expense[]; settlements:Settlement[]; version:number; ownerId:string;
 budget?:number; archived?:boolean; description?:string
}
export interface Session {token:string;userId:string;name:string}