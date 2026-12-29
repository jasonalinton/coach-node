// http://localhost:7104 is HTTP/1.1 only - requests queue behind Chrome's 6-connection limit, so desktop uses HTTPS on 7105
const host = window.location.hostname
const isLocalhost = host === "localhost" || host === "127.0.0.1"
/* Opened from another device on the LAN (e.g. a phone at http://<mac-ip>:5173): reach the API on the
 * same host over plain HTTP 7104, since the localhost dev cert isn't valid there */
const DEV_URL = isLocalhost ? "https://localhost:7105" : `http://${host}:7104`
const PROD_URL = "https://coach-eea3hnh7fje3gxhw.canadacentral-01.azurewebsites.net"
// `vite build` uses PROD_URL, `vite` (dev) uses DEV_URL. Set VITE_API_URL to override either.
export const URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? PROD_URL : DEV_URL)
import { isHubConnected } from "../store/socket";

import { useMetricStore } from '@/store/metricStore'
import { useGoalStore } from '@/store/goalStore'
import { useTodoStore } from '@/store/todoStore'
import { useRoutineStore } from '@/store/routineStore'
import { useIterationStore } from '@/store/iterationStore'
import { useEventStore } from '@/store/eventStore'
import { usePhysicalStore } from '@/store/physicalStore'

let requests = [];

function shouldRequest(endpoint, props) {
    var doRequest = requests.some(r => r.endpoint == endpoint && JSON.stringify(r.props) == JSON.stringify(props));
    return doRequest;
}

export async function attemptPostEndpoint(controller, endpoint, props, headers)  {
    let request = {
        controller,
        endpoint,
        props,
        time: new Date(),
        isProcessing: true
    };
    if (!shouldRequest(endpoint, props)) {
        requests.push(request);
        let dropRequest = () => { requests = requests.filter(r => r !== request); };

        return postEndpoint(controller, endpoint, props, headers).then(response => {
            if (!response || !response.status || !response.status.success) {
                dropRequest();
                return;
            }
            request.isProcessing = false;
            return response;
        })
    }
}

export async function postEndpoint(controller, endpoint, data, headers) {
    return fetch(`${URL}/api/${controller}/${endpoint}`, {
        method: 'POST',
        headers: { 
            'Content-Type': 'application/json',
            'Return-Updates': !isSignalRConnected(),
            ...headers
         },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(onResponse)
    .then((response) => {
        if (response.status.success) {
            return response;
        } else {
            console.error('Error:', response.status.message);
            alert(response.status.message)
            return response;
        }
    })
    .catch(error => {
        console.error('Error:', error);
    });
}

function isSignalRConnected() {
    let isConnected = isHubConnected("coachHub");
    return isConnected;
}

function onResponse(response) {
    if (response.updates) {
        let metricStore = useMetricStore();
        let goalStore = useGoalStore();
        let todoStore = useTodoStore();
        let routineStore = useRoutineStore();
        let iterationStore = useIterationStore();
        let eventStore = useEventStore();
        let physicalStore = usePhysicalStore();
        
        metricStore.runUpdates(response.updates);
        goalStore.runUpdates(response.updates);
        todoStore.runUpdates(response.updates);
        routineStore.runUpdates(response.updates);
        iterationStore.runUpdates(response.updates);
        eventStore.runUpdates(response.updates);
        physicalStore.runUpdates(response.updates);
    }
    return response;
}