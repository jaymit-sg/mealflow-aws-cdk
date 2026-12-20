import {EventBridgeEvent} from 'aws-lambda';
export const handler=async(e:EventBridgeEvent<string,{orderId:string;status:string}>)=>{
 console.log(JSON.stringify({type:'CUSTOMER_NOTIFICATION',orderId:e.detail.orderId,status:e.detail.status,text:`Your MealFlow order is now ${e.detail.status}.`}));
};
