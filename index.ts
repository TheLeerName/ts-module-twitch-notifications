import * as Core from "../../index.js";
import { Module as TwitchModule } from "../twitch/index.js";
import { UserStateManager } from "./managers/user.js";
//import { StreamStateManager } from "./managers/stream.js";
/*import { Channel, Channels } from "./channel.js";
import type { Stream, StreamLive, StreamGettingVOD } from "./stream.js";
import Polling from "./polling.js";*/

import * as Twitch from "twitch.ts";
import EventEmitter from "node:stream";

/*export interface Events {
	online: (channel: Channel<StreamLive>) => void;
	progress: (channel: Channel<StreamLive>) => void;
	progress_changed_entries: (channel: Channel<StreamLive>, entryNames: Awaited<ReturnType<Stream["updateFromRequest"]>>) => void;
	offline: (channel: Channel<StreamGettingVOD>) => void;
	vod_found: (channel: Channel<StreamGettingVOD>, vodURL: string) => void;
	vod_no_more_tries: (channel: Channel<StreamGettingVOD>) => void;
}*/

const TWITCH_MODULE_NAME = "twitch" as const;

export class Module extends EventEmitter implements Core.IModule {
	readonly name = "twitch-notifications" as const;
	readonly data!: Data;
	readonly core!: Core.Core;
	readonly log!: Core.ModuleLogFunctions;
	readonly twitch!: TwitchModule;
	readonly users!: UserStateManager;
	//readonly channels!: ChannelStateManager;
	//readonly streams!: StreamStateManager;
	/*readonly channels = new Channels();
	readonly polling = new Polling();*/

	readonly TRIES_TO_GET = 360;

	constructor() {
		super();
		//throw new Error("nope.");

		Core.default.modules.setReadonlyFields(this, {core: Core.default});
		this.core.modules.instances.delete(this);
		this.core.modules.onInitialize<TwitchModule>(this, TWITCH_MODULE_NAME, "before", module => this.beforeTwitchInitialize(module));
		this.core.modules.onInitialize<TwitchModule>(this, TWITCH_MODULE_NAME, "after", module => this.afterTwitchInitialize(module));
	}

	protected beforeTwitchInitialize(twitch: TwitchModule) {
		this.core.modules.setReadonlyFields(this, {
			data: new Data(this),
			core: this.core,
			log: this.core.log.makeFunctions(this.name),
			twitch,
			users: new UserStateManager(),
			//streams: new StreamStateManager(),
		});
		this.data.initialize();

		//this.channels.registerTwitchCallbacks();
		//this.channels.search
		//this.channels.getOrCreate("");

		this.users.registerTwitchCallbacks();
		this.twitch
			.once("beforeFirstTokenValidation", t => t.addScopes("user:read:chat"))
			.once("afterFirstTokenValidation", () => this.afterTwitchFirstTokenValidation())
			.ws
				/*.on("channel.chat.message", message => this.onChannelChatMessage(message))*/;

		/*this.twitch.ws
			.on("stream.online", message => this.onStreamOnline(message))
			.on("stream.offline", message => this.onStreamOffline(message));*/

		this.core.modules.instances.add(this);
	}

	protected afterTwitchInitialize(twitch: TwitchModule | string) {
		if (typeof twitch === "string") {
			this.log.error("Module was disabled", {error: `Module "${TWITCH_MODULE_NAME}" returned error on initializing`});
			this.core.modules.instances.delete(this);
		}
	}

	fatalWithDisabling(msg: any, options?: Parameters<typeof this.log.fatal>[1]): never {
		this.data.disabled = true;
		this.data.save().then(() => this.log.fatal(msg, options));
		return undefined as never;
	}

	protected async afterTwitchFirstTokenValidation() {
		const query = "deepins02";
		process.stdout.write(`Getting user with query ${query}... `);
		const counter = new Core.Counter();
		const user = await this.users.fetchFromUsersSearchResult(await this.users.parent.search({query, first: 1}));

		if (!user.parent.isUnavailable()) {
			console.log(`User not found!`);
			return;
		}
		console.log(`Finished! (${counter.stamp()}ms)`);
		for (const field of Object.getOwnPropertyNames(user)) {
			if (field === "id" || field === "login" || field === "available" || field === "partial") continue;

			if (field === "name")
				console.log(`  user: ${user.parent.name} (${user.parent.id})`);
			else if ((user.parent as any)[field] != null)
				console.log(`  ${field}: ${(user.parent as any)[field]}`);
		}

		counter.reset();
		process.stdout.write(`Subscribing to events... `);
		await user.subscribeAll(true);
		console.log(`Finished! (${counter.stamp()}ms)`);
		const seconds = 15;
		console.log(`Awaiting ${seconds} seconds to unsubscribe...`);
		setTimeout(async() => {
			counter.reset();
			process.stdout.write(`Unsubscribing from events... `);
			await user.unsubscribeAll();
			console.log(`Finished! (${counter.stamp()}ms)`);
		}, seconds * 1000);
	}

	/*protected async onChannelChatMessage(message: Twitch.EventSub.ChannelChatMessage.MessageNotification) {
		const event = message.payload.event;
		console.log(`  ${event.chatter_user_name}: ${event.message.text}`);
	}*/

	/** Do not forget `data.save()` after doing this */
	/*async addChannelByLogin(login: string) {
		const channel = await this.channels.addFromRequestByLogin(login);

		await this.twitch.ws.subscribeToEvent(Twitch.EventSub.StreamOnline.RequestBody, {broadcaster_user_id: channel.id});
		channel.streamOnlineSubIndex = this.twitch.ws.subscriptions.length - 1;
		await this.twitch.ws.subscribeToEvent(Twitch.EventSub.StreamOffline.RequestBody, {broadcaster_user_id: channel.id});
		channel.streamOnlineSubIndex = this.twitch.ws.subscriptions.length - 1;

		await channel.stream.updateFromRequest();
		if (channel.stream.isLive())
			this.emit("online", channel as Channel<StreamLive>);

		return channel;
	}*/

	/** Do not forget `data.save()` after doing this */
	/*async removeChannelByLogin(login: string) {
		const channel = this.channels.getByLogin(login);
		if (!channel) return;
		channel.enabled = false;
		//this.channels.deleteValue(channel);

		if (channel.streamOnlineSubIndex)
			await this.twitch.ws.unsubscribeFromEvent(channel.streamOnlineSubIndex);
		if (channel.streamOfflineSubIndex)
			await this.twitch.ws.unsubscribeFromEvent(channel.streamOfflineSubIndex);
	}*/

	//protected mults: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
	/** converts from ISO 8601 format to milliseconds, doesnt support months and greater */
	/*iso8601ToDecimalTime(duration: string): number {
		var seconds = 0;
		while(true) {
			const part = parseInt(duration);
			duration = duration.substring(`${part}`.length);
			if (!isNaN(part)) seconds += part * (this.mults[duration.charAt(0)] ?? 1);
			else return seconds * 1000;
			duration = duration.substring(1);
		}
	}*/

	/*protected async onTwitchInitialized() {
		for (const [id, channel] of this.channels) {
			await this.twitch.ws.subscribeToEvent(Twitch.EventSub.StreamOnline.RequestBody, {broadcaster_user_id: id});
			await this.twitch.ws.subscribeToEvent(Twitch.EventSub.StreamOffline.RequestBody, {broadcaster_user_id: id});

			const prevStatus = channel.stream.status;
			await channel.stream.updateFromRequest();
			if (channel.stream.isLive() && prevStatus === "offline")
				this.emit("online", channel as Channel<StreamLive>);
			if (channel.stream.isGettingVOD() && prevStatus === "live")
				this.emit("offline", channel as Channel<StreamGettingVOD>);
		}
		this.polling.runOrStop();
	}*/

	/*protected async onStreamOnline(message: Twitch.EventSub.StreamOnline.MessageNotification) {
		const event = message.payload.event;
		if (event.type !== "live") return;
		const channel = this.channels.get(event.broadcaster_user_id);
		if (!channel) return;

		await channel.stream.updateFromRequest();
		if (!channel.stream.isLive())
			return this.fatalWithDisabling(`Module was disabled`, {error: `channels["${channel.id}"].stream.status is not "live"`});
		this.emit("online", channel as Channel<StreamLive>);
		this.polling.run();
	}*/
	/*protected async onStreamOffline(message: Twitch.EventSub.StreamOffline.MessageNotification) {
		const event = message.payload.event;
		const channel = this.channels.get(event.broadcaster_user_id);
		if (!channel) return;

		await channel.stream.updateFromRequest();
		if (!channel.stream.isGettingVOD())
			return this.fatalWithDisabling(`Module was disabled`, {error: `channels["${channel.id}"].stream.status is not "getting_vod"`});
		this.emit("offline", channel as Channel<StreamGettingVOD>);
		this.polling.runOrStop();
	}*/

	/*override once<EventName extends keyof Events>(eventName: EventName, listener: Events[EventName]) {
		return super.once(eventName, listener);
	}
	override prependOnceListener<EventName extends keyof Events>(eventName: EventName, listener: Events[EventName]) {
		return super.prependOnceListener(eventName, listener);
	}
	override on<EventName extends keyof Events>(eventName: EventName, listener: Events[EventName]) {
		return super.on(eventName, listener);
	}
	override prependListener<EventName extends keyof Events>(eventName: EventName, listener: Events[EventName]) {
		return super.prependListener(eventName, listener);
	}
	override off<EventName extends keyof Events>(eventName: EventName, listener: Events[EventName]) {
		return super.off(eventName, listener);
	}
	override emit<EventName extends keyof Events>(eventName: EventName, ...args: Parameters<Events[EventName]>) {
		return super.emit(eventName, ...args);
	}*/
}

export class Data extends Core.BaseData {
	/** Module will disable itself on next app start, when fatal error will occure */
	disabled: boolean = false;
	/** If this `true`, next call of {@link save()} will save data */
	needsSave = false;

	declare protected module: Module;

	initialize() {
		const json = this.getSavedFields();
		this.needsSave = true;

		/*this.needsSave = !this.registerFieldArray(json, "channels",
			savedValue => this.module.channels.fromJSON(savedValue),
			() => this.module.channels.toJSON(),
		);*/
		this.needsSave = !this.registerFieldBoolean(json, "disabled");

		this.save();
		return this;
	}

	async save(force?: boolean) {
		if (force || this.needsSave) {
			await super.save();
			this.needsSave = false;
		}
	}
}

export default new Module();

/*export * from "./managers/channel.js";
export * from "./managers/stream.js";*/