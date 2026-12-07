import Module from "../index.js";
import type { Subscription, UserState as ParentState, UserStateCachedFields as ParentStateCachedFields } from "../../twitch/index.js";
import { EventSub } from "twitch.ts";

export interface UserStateSave {
	id: string;
	available?: false;
}

export class UserState {
	readonly id!: string;

	get parent() {
		return Module.twitch.users.getOrCreate(this.id);
	}
	get stream() {
		return Module.twitch.streams.getOrCreate(this.id);
	}
	get manager() {
		return Module.users;
	}
	get subscriptions() {
		if (this._subscriptions != null) return this._subscriptions;
		this._subscriptions = [
			Module.twitch.ws.makeSubscription(EventSub.StreamOnline.RequestBody, {broadcaster_user_id: this.id}),
			Module.twitch.ws.makeSubscription(EventSub.StreamOffline.RequestBody, {broadcaster_user_id: this.id}),
			Module.twitch.ws.makeSubscription(EventSub.ChannelChatMessage.RequestBody, {broadcaster_user_id: this.id, user_id: Module.twitch.authorization.user_id}),
		];
		return this._subscriptions;
	}
	protected _subscriptions: Subscription[] | undefined;

	/** @param force If `true`, just resubscribes to all events of this channel */
	async subscribeAll(force?: boolean) {
		return Module.twitch.ws.subscribeAll(this.subscriptions.map(s => s.internalID));
	}

	async unsubscribeAll() {
		return Module.twitch.ws.unsubscribeAll(this.subscriptions.map(s => s.internalID));
	}

	constructor(id: string) {
		this.id = id;
	}

	fromJSON(json: UserStateSave) {
		if (json.available == null)
			this.parent.available = true;
	}
	toJSON(): UserStateSave {
		return {
			id: this.id,
			available: this.parent.available ? undefined : false,
		};
	}
}

export interface UserStateCached extends UserState {
	parent: ParentState & ParentStateCachedFields;
}