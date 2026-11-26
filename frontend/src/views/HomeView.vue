<script setup lang="ts">

import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import moment from 'moment'

import API, { type Note } from '../api/index'

const content = ref("")
const noteListData = ref<Note[]>([])
const noteEditData = ref<Record<string, { content: string } | undefined>>({})

const refreshNoteList = () => {
  if (!localStorage.getItem('token')) return
  API.NOTE.LIST().then((data) => {
    noteListData.value = data
  })
}

const onSaveNote = () => {
  API.NOTE.ADD({ content: content.value }).then(() => {
    content.value = ''
    ElMessage({
      message: '保存笔记成功',
      type: 'success'
    })
    noteEditData.value = {}
    refreshNoteList()
  })
}

const onDelNote = ({ uuid }: Pick<Note, 'uuid'>) => {
  API.NOTE.DEL({ uuid }).then(() => {
    ElMessage({
      message: '删除笔记成功',
      type: 'success'
    })
    refreshNoteList()
  })
}

const onEditNote = ({ uuid, content }: Pick<Note, 'uuid' | 'content'>) => {
  noteEditData.value[uuid] = {
    content: decodeURIComponent(content)
  }
}

const onEditNoteCancel = ({ uuid }: Pick<Note, 'uuid'>) => {
  delete noteEditData.value[uuid]
}

const onEditNoteSave = ({ uuid, content }: Pick<Note, 'uuid' | 'content'>) => {
  API.NOTE.EDIT({ uuid, content }).then(() => {
    delete noteEditData.value[uuid]
    refreshNoteList()
    ElMessage.success('保存笔记成功')
  })
}

onMounted(() => {
  refreshNoteList()
})
</script>

<template>
  <!-- <main v-if="token"> -->
  <main v-if="$store.state.token">
    <div class="note-save">
      <!-- 11 {{ $store.state.token }} -->
      <!-- <el-row>
        <el-col :span="24">
          <h1 class="title">龚思凯笔记</h1>
        </el-col>
      </el-row> -->
      <!-- <input v-model="content" /> -->
      <!-- <input v-model="content" placeholder="点我输入笔记内容"/> -->
      <el-row>
        <el-col :span="15">
          <el-input v-model="content" placeholder="点我输入笔记内容"/>
        </el-col>
      <!-- <button @click="onClick(1)">add note</button> -->
      <!-- <button @click="onClick(1)">保存笔记</button> -->
      <!-- <button @click="onSaveNote()">保存笔记</button> -->
        <el-col :span="9">
          <!-- <el-button class="save-button" type="primary" @click="onSaveNote()" :disabled="''">保存笔记</el-button> -->
          <el-button class="save-button" type="primary" @click="onSaveNote()">保存笔记</el-button>
        </el-col>
      </el-row>
    </div>
    <!-- <TheWelcome /> -->
    <!-- <div v-for="(item, index) in list" :key="index"> -->
    <div v-for="item in noteListData" :key="item.uuid">
      <hr />
      <div class="note-buttons">
        <!-- <el-button type="primary" :icon="Edit" circle /> -->
        <!-- <button v-if="!noteEditData[item.uuid]" @click="onEditNote({ uuid: item.uuid, content: item.content })">编辑</button> -->
        <el-button type="primary"  v-if="!noteEditData[item.uuid]" @click="onEditNote({ uuid: item.uuid, content: item.content })">编辑</el-button>
        <!-- <button v-if="noteEditData[item.uuid]" @click="onEditNoteCancel({ uuid: item.uuid })">取消编辑</button> -->
        <el-button type="primary" v-if="noteEditData[item.uuid]" @click="onEditNoteCancel({ uuid: item.uuid })">取消编辑</el-button>
        <!-- <button v-if="noteEditData[item.uuid]" @click="onEditNoteSave({ uuid: item.uuid, content: noteEditData[item.uuid]!.content })">保存编辑</button> -->
        <el-button type="primary" v-if="noteEditData[item.uuid]" @click="onEditNoteSave({ uuid: item.uuid, content: noteEditData[item.uuid]!.content })">保存编辑</el-button>
        <!-- <el-button type="danger" :icon="Delete" circle /> -->
        <!-- <button v-if="!noteEditData[item.uuid]" @click="onDelNote({ uuid: item.uuid })">删除</button> -->
        <el-button type="danger" v-if="!noteEditData[item.uuid]" @click="onDelNote({ uuid: item.uuid })">删除</el-button>
      </div>
      <div>
        <p class="note-date">
          <!-- {{ decodeURIComponent(moment(item.create_time).format('lll')) }} -->
          <!-- {{ decodeURIComponent(moment(item.create_time, "YYYY MM DD hh:mm:ss")) }} -->
          <!-- {{ decodeURIComponent(moment(item.create_time).format("YYYY MM DD hh:mm:ss")) }} -->
          <!-- {{ decodeURIComponent(moment(item.create_time).format("YYYY-MM-DD hh:mm:ss")) }} -->
          {{ decodeURIComponent(moment(item.create_time).format("YYYY年MM月DD日 HH时mm分ss秒")) }}
        </p>
        <!-- <p>
          {{ decodeURIComponent(item.content) }}
        </p> -->
        <!-- <textarea width="200" v-if="!noteEditData[item.uuid]" disabled>
          {{ decodeURIComponent(item.content) }}
        </textarea> -->
        <!-- <p class="note-text" v-if="!noteEditData[item.uuid]" disabled v-html="`${decodeURIComponent(item.content)}`"> -->
        <!-- <p class="note-text" v-if="!noteEditData[item.uuid]" disabled v-html="item.content"> -->
        <div class="note-text" v-if="!noteEditData[item.uuid]">
          <!-- {{ decodeURIComponent(item.content) }} -->
          <!-- 1 -->
          <!-- <span v-html="decodeURIComponent(item.content.replace('\n', '<br />'))"></span> -->
          <!-- <span v-html="decodeURIComponent(item.content.replace('%0A', '<br />'))"></span> -->
          <!-- <span v-html="decodeURIComponent(item.content.replaceAll('%20', `<span style='visiblity: hidden'>1</span>`).replaceAll('%0A', '<br />'))"></span> -->

          <!-- <vue-markdown :content="item.content"></vue-markdown> -->
          <my-markdown :source="decodeURIComponent(item.content || '')" />

          <!-- <span v-html="decodeURIComponent( (item.content || '').replaceAll('%20', `<span style='visibility: hidden'>8</span>`).replaceAll('%0A', '<br />'))"></span> -->

        </div>
        <!-- <textarea class="note-textarea note-textarea-text" v-if="noteEditData[item.uuid]" v-model="noteEditData[item.uuid]!.content"></textarea> -->

        <!-- <textarea class="note-textarea note-textarea-text" rows="5" v-if="noteEditData[item.uuid]" v-model="noteEditData[item.uuid]!.content"></textarea> -->
        <textarea class="note-textarea note-textarea-text" rows="15" v-if="noteEditData[item.uuid]" v-model="noteEditData[item.uuid]!.content"></textarea>
        <!-- <textarea class="note-textarea note-textarea-text" :rows="((item || {}).content || '').match(/%0A/g).length > 5 ? item.content.match(/%0A/g).length : 5" v-if="noteEditData[item.uuid]" v-model="noteEditData[item.uuid]!.content"></textarea> -->
        <!-- <br /> -->
        <!-- <hr /> -->
      </div>
      <div>

      </div>
    </div>
    <!-- <input v-model="content" />
    <button @click="onClick(1)">add note</button> -->
    <br />
    <br />
    <br />
    <br />
    <br />
  </main>
  <!-- <main v-if="!token"> -->
  <main v-if="!$store.state.token">
    <!-- <div> -->
      <!-- 未登录 -->
      <!-- 11 {{ JSON.stringify($store.state) }} -->
    <!-- </div> -->
    <h1 class="not-login">
      未登录
      <!-- 11 {{ JSON.stringify($store.state) }} -->
    </h1>
  </main>
</template>

<style>
  /* .title {
    padding: 10px 0px;
  } */
  .note-save, .note-buttons {
    padding: 10px 20px;
  }
  .note-date {
    padding: 0px 20px 10px 20px;
  }
  .note-text {
    padding: 0px 20px 10px 20px;
  }
  .note-textarea {
    margin: 0px 20px 10px 20px;
    /* width: 300px; */
    width: 88%;
  }
  .note-textarea {
    padding: 10px 20px;
  }
  .save-button {
    margin-left: 10px;
  }
  .not-login {
    padding-top: 10px;
    text-align: center;
  }
</style>
